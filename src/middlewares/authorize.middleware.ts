import type { RequestHandler } from "express";
import getPool from "../config/db.js";
import { getConfig } from "../config/env.config.js";
import { MESSAGES } from "../constants/message.constants.js";
import asyncWrapper from "../utils/asyncWrapper.js";
import logger from "../utils/logger.js";

// ─── In-memory caches ──────────────────────────────────────────────────────────
// Keyed by lowercase email. Avoids a DB hit per request while staying reasonably fresh.
const CACHE_TTL_MS = 60 * 60 * 1000; // 60 minutes

interface CacheEntry<T> {
  value: T;
  cachedAt: number;
}

const roleCache = new Map<string, CacheEntry<string>>();
const userIdCache = new Map<string, CacheEntry<string>>();

const readCache = <T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  now: number,
): T | undefined => {
  const cached = cache.get(key);
  return cached && now - cached.cachedAt < CACHE_TTL_MS ? cached.value : undefined;
};

/**
 * Fetches the active user's roleCode from DB, using an in-memory cache.
 * Returns null if the user does not exist or is inactive.
 *
 * @returns roleCode (original casing from DB), or null
 */
export const getRoleCodeByEmail = async (email: string): Promise<string | null> => {
  const key = email.toLowerCase();
  const now = Date.now();

  const cached = readCache(roleCache, key, now);
  if (cached !== undefined) {
    logger.debug({ email }, "authorize: role served from cache");
    return cached;
  }

  const { rbacSchema } = getConfig();
  const result = await getPool().query<{ roleCode: string }>(
    `
    SELECT r.role_code AS "roleCode"
    FROM   ${rbacSchema}.app_user au
    JOIN   ${rbacSchema}.role      r  ON r.role_id = au.role_id
    WHERE  LOWER(au.email) = LOWER($1)
      AND  au.is_active = TRUE
    LIMIT 1
  `,
    [email],
  );
  const row = result.rows[0];

  // User not found / inactive — do NOT cache so deactivations take effect immediately
  if (!row) return null;

  roleCache.set(key, { value: row.roleCode, cachedAt: now });
  logger.debug({ email, roleCode: row.roleCode }, "authorize: role fetched from DB and cached");
  return row.roleCode;
};

/**
 * Fetches the active user's user_id from DB, using an in-memory cache.
 * Returns null if the user does not exist or is inactive.
 * (BIGINT — pg returns it as a string.)
 */
export const getUserIdByEmail = async (email: string): Promise<string | null> => {
  const key = email.toLowerCase();
  const now = Date.now();

  const cached = readCache(userIdCache, key, now);
  if (cached !== undefined) {
    logger.debug({ email }, "authorize: UserID served from cache");
    return cached;
  }

  const { rbacSchema } = getConfig();
  const result = await getPool().query<{ userId: string }>(
    `
    SELECT au.user_id AS "userId"
    FROM   ${rbacSchema}.app_user au
    WHERE  LOWER(au.email) = LOWER($1)
      AND  au.is_active = TRUE
    LIMIT 1
  `,
    [email],
  );
  const row = result.rows[0];

  if (!row) return null;

  userIdCache.set(key, { value: row.userId, cachedAt: now });
  logger.debug({ email, userId: row.userId }, "authorize: userId fetched from DB and cached");
  return row.userId;
};

/** Clears the cached role for a specific user (call after role/status changes). */
export const clearRoleCache = (email: string): void => {
  roleCache.delete(email.toLowerCase());
};

/**
 * Role-based authorization middleware factory.
 *
 * - Must be placed AFTER `authenticateJwt` in the middleware chain.
 * - Accepts one or more role codes (case-insensitive comparison against DB value).
 * - Returns 403 Forbidden when the caller's role is not in the allowed list.
 *
 * @example
 * router.post("/add-user", authenticateJwt, authorize("sysadmin"), addUser);
 * router.post("/get-data", authenticateJwt, authorize("user", "superuser"), getTickets);
 */
export const authorize = (...allowedRoles: string[]): RequestHandler => {
  // Pre-lowercase the allowed list once at definition time (not per request)
  const allowedLower = allowedRoles.map((r) => r.toLowerCase());

  return asyncWrapper(async (req, res, next) => {
    const email = req.user?.email;

    if (!email) {
      logger.warn("authorize: no email on req.user — authenticateJwt may be missing");
      return res.sendResponse(MESSAGES.unauthorized);
    }

    const roleCode = await getRoleCodeByEmail(email);

    // User not found in DB or inactive
    if (!roleCode) {
      return res.sendResponse(MESSAGES.forbidden);
    }

    if (!allowedLower.includes(roleCode.toLowerCase())) {
      logger.warn(
        { email, roleCode, allowedRoles },
        "authorize: role not permitted for this route",
      );
      return res.sendResponse(MESSAGES.forbidden);
    }
    return next();
  });
};
