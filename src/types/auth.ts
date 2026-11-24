import type { JwtPayload } from "jsonwebtoken";
import type { Id } from "./common.js";

/**
 * Decoded Azure AD access token attached to `req.user` by `authenticateJwt`.
 * `email` is copied from the `unique_name` claim.
 */
export interface AuthUser extends JwtPayload {
  unique_name?: string;
  email: string;
  /** Not populated by the current auth flow; controllers fall back to 1. */
  userId?: Id;
}
