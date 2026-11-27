import { getConfig } from "../../config/env.config.js";
import { recordLoginModel } from "./auth.model.js";
import type { UserProfile } from "./auth.types.js";

/**
 * Called once after SSO sign-in: stamps the last-login time and returns the user's profile,
 * or null if the email isn't in tbl_app_user.
 */
export const verifyAccessService = async (email: string): Promise<UserProfile | null> => {
  const user = await recordLoginModel(email);
  return user ? { ...user, appType: getConfig().appType } : null;
};
