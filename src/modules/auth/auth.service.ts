import { getConfig } from "../../config/env.config.js";
import { recordLoginModel, revokeTokenModel, updateLanguageModel } from "./auth.model.js";
import type { AppLanguage, LanguagePreference, UserProfile } from "./auth.types.js";

/**
 * Called once after SSO sign-in: stamps the last-login time and returns the user's profile,
 * or null if the email isn't in tbl_app_user.
 */
export const verifyAccessService = async (email: string): Promise<UserProfile | null> => {
  const user = await recordLoginModel(email);
  return user ? { ...user, appType: getConfig().appType } : null;
};

/** Signs the caller out: their current token stops working before it expires. */
export const logoutService = async (
  userId: string,
  tokenId: string,
  expiresAt: number,
): Promise<void> => revokeTokenModel(userId, tokenId, expiresAt);

/** Saves the caller's language. Null if the user no longer exists. */
export const updateLanguageService = async (
  userId: string,
  language: AppLanguage,
): Promise<LanguagePreference | null> =>
  (await updateLanguageModel(userId, language)) ? { preferredLanguage: language } : null;
