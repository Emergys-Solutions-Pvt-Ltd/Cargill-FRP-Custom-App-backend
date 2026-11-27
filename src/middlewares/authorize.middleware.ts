import type { RequestHandler } from "express";
import getPool from "../config/db.js";
import { appUserTable } from "../config/tables.js";
import { MESSAGES } from "../constants/message.constants.js";
import type { AppRole } from "../types/auth.js";
import asyncWrapper from "../utils/asyncWrapper.js";
import logger from "../utils/logger.js";

/** The caller as stored in gold.tbl_app_user. */
export interface AppUserProfile {
  /** col_user_id (BIGINT, as a string). */
  userId: string;
  /** col_user_name, or the email when the name is empty. */
  userName: string;
  role: AppRole;
}

// ─── Per-process cache ─────────────────────────────────────────────────────────
// Keyed by lowercase email. Users are hard-deleted and the cache isn't shared between instances,
// so keep the TTL short: a deleted or changed user loses or changes access within a minute
// everywhere, immediately on the instance that made the change (clearUserCache).
const CACHE_TTL_MS = 60 * 1000;

interface CacheEntry {
  value: AppUserProfile;
  cachedAt: number;
}

const userCache = new Map<string, CacheEntry>();

/**
 * Looks up the user by email (case-insensitive, uses gold_uq_app_user_email_ci).
 * Returns null if there is no such user. Misses aren't cached, so a newly added user works at once.
 */
export const getAppUserByEmail = async (email: string): Promise<AppUserProfile | null> => {
  const key = email.toLowerCase();
  const now = Date.now();

  const cached = userCache.get(key);
  if (cached && now - cached.cachedAt < CACHE_TTL_MS) return cached.value;

  const result = await getPool().query<AppUserProfile>(
    `SELECT col_user_id::text                    AS "userId",
            COALESCE(col_user_name, col_email)   AS "userName",
            LOWER(col_role)                      AS "role"
     FROM   ${appUserTable()}
     WHERE  LOWER(col_email) = LOWER($1)
     LIMIT  1`,
    [email],
  );
  const row = result.rows[0];
  if (!row) {
    userCache.delete(key);
    return null;
  }

  userCache.set(key, { value: row, cachedAt: now });
  return row;
};

/** Drops the cached profile for one user (call after editing or deleting them). */
export const clearUserCache = (email: string): void => {
  userCache.delete(email.toLowerCase());
};

/**
 * Role-based authorization middleware factory.
 *
 * - Must be placed AFTER `authenticateJwt` in the middleware chain.
 * - Returns 403 when the caller isn't in tbl_app_user or their role isn't allowed.
 * - On success, adds `userId`, `userName` and `role` to `req.user`.
 *
 * @example
 * router.post("/add-user", authenticateJwt, authorize("sysadmin"), addUser);
 * router.post("/get-invoices", authenticateJwt, authorize("user"), getInvoices);
 */
export const authorize = (...allowedRoles: AppRole[]): RequestHandler => {
  const allowed = new Set<string>(allowedRoles);

  return asyncWrapper(async (req, res, next) => {
    const email = req.user?.email;
    if (!req.user || !email) {
      logger.warn("authorize: no email on req.user — authenticateJwt may be missing");
      return res.sendResponse(MESSAGES.unauthorized);
    }

    const profile = await getAppUserByEmail(email);
    if (!profile) {
      logger.warn({ email }, "authorize: caller is not an FRP user");
      return res.sendResponse(MESSAGES.forbidden);
    }

    if (!allowed.has(profile.role)) {
      logger.warn(
        { email, role: profile.role, allowedRoles },
        "authorize: role not permitted for this route",
      );
      return res.sendResponse(MESSAGES.forbidden);
    }

    req.user = { ...req.user, ...profile };
    return next();
  });
};
