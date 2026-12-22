import type { AppRole } from "../../types/auth.js";

/** Languages the UI offers. Values allowed in tbl_app_user.col_preferred_language. */
export const APP_LANGUAGES = ["en", "es"] as const;
export type AppLanguage = (typeof APP_LANGUAGES)[number];

/**
 * The user's saved language (db/init/04_user_preferences.sql). The data team adds it to the shared
 * environments separately from an API release.
 */
export const PREFERRED_LANGUAGE_COLUMN = "col_preferred_language";

/** Row returned by the verify-access query (gold.tbl_app_user). */
export interface UserProfileRow {
  /** col_user_id (BIGINT, as a string). */
  userId: string;
  userGuid: string;
  userName: string | null;
  email: string;
  role: AppRole;
  lastLoginAt: Date | null;
  /** Language the user last picked; null until they pick one (the frontend uses its default). */
  preferredLanguage: AppLanguage | null;
}

/** Profile returned to the client by POST /auth/verify-access. */
export interface UserProfile extends UserProfileRow {
  appType: string;
}

/** POST /auth/update-language body. */
export interface UpdateLanguageBody {
  language: AppLanguage;
}

/** POST /auth/update-language response data. */
export interface LanguagePreference {
  preferredLanguage: AppLanguage;
}
