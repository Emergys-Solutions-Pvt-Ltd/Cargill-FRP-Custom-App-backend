import type { RequestHandler } from "express";
import getPool from "../config/db.js";
import { appUserTable, REVOKED_TOKENS_COLUMN } from "../config/tables.js";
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

/**
 * Looks up the user by email (case-insensitive, uses gold_uq_app_user_email_ci).
 * Returns null if there is no such user. `tokenRevoked` is true if the user signed out with this
 * token (POST /auth/logout); it is read through `to_jsonb(u)` so that requests keep working where
 * the column doesn't exist yet.
 *
 * Deliberately not cached. Roles change (edit-user) and users are hard-deleted, and the API can
 * run as several instances that share no memory: any cache would let a demoted or deleted admin
 * keep their old access on the instances that didn't make the change, until it expired. Reading
 * the row on every request makes a change apply to the caller's next request everywhere, at the
 * cost of one unique-index lookup on a small table.
 */
export const getAppUserByEmail = async (
  email: string,
  tokenId?: string,
): Promise<(AppUserProfile & { tokenRevoked: boolean }) | null> => {
  const result = await getPool().query<AppUserProfile & { tokenRevoked: boolean }>(
    `SELECT u.col_user_id::text                    AS "userId",
            COALESCE(u.col_user_name, u.col_email) AS "userName",
            LOWER(u.col_role)                      AS "role",
            COALESCE((to_jsonb(u) -> '${REVOKED_TOKENS_COLUMN}') ? $2::text, FALSE) AS "tokenRevoked"
     FROM   ${appUserTable()} AS u
     WHERE  LOWER(u.col_email) = LOWER($1)
     LIMIT  1`,
    [email, tokenId ?? null],
  );
  return result.rows[0] ?? null;
};

/**
 * Role-based authorization middleware factory.
 *
 * - Must be placed AFTER `authenticateJwt` in the middleware chain.
 * - Returns 401 when the caller has signed out with this token.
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

    const caller = await getAppUserByEmail(email, req.user.tokenId);
    if (!caller) {
      logger.warn({ email }, "authorize: caller is not an FRP user");
      return res.sendResponse(MESSAGES.forbidden);
    }

    const { tokenRevoked, ...profile } = caller;
    if (tokenRevoked) {
      logger.warn({ email }, "authorize: token was used after sign-out");
      return res.sendResponse(MESSAGES.unauthorized);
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
