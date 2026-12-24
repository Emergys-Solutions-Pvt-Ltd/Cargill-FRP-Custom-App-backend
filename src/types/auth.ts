import type { JwtPayload } from "jsonwebtoken";

/** Values allowed in tbl_app_user.col_role (chk_app_user_role). */
export type AppRole = "sysadmin" | "user";

/**
 * Caller attached to `req.user`. `authenticateJwt` sets `email` (from the Azure AD `unique_name`
 * claim, or the dev-bypass header); `authorize` adds the rest from gold.tbl_app_user.
 */
export interface AuthUser extends JwtPayload {
  unique_name?: string;
  email: string;
  /** Identifies this access token (see tokenIdOf). Absent with the dev-bypass header. */
  tokenId?: string;
  /** tbl_app_user.col_user_id (BIGINT, as a string). */
  userId?: string;
  /** col_user_name, or the email when the name is empty. */
  userName?: string;
  role?: AppRole;
}
