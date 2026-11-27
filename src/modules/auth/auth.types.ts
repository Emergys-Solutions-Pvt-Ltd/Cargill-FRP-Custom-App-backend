import type { AppRole } from "../../types/auth.js";

/** Row returned by the verify-access query (gold.tbl_app_user). */
export interface UserProfileRow {
  /** col_user_id (BIGINT, as a string). */
  userId: string;
  userGuid: string;
  userName: string | null;
  email: string;
  role: AppRole;
  lastLoginAt: Date | null;
}

/** Profile returned to the client by POST /auth/verify-access. */
export interface UserProfile extends UserProfileRow {
  appType: string;
}
