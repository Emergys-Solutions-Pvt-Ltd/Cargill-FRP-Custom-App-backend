import { getConfig } from "../../config/env.config.js";
import {
  addLastLoginModel,
  getUserByEmailModel,
  getUserByEmailPasswordModel,
} from "./auth.model.js";
import type { UserProfile, UserProfileRow } from "./auth.types.js";

const withAppType = (user: UserProfileRow | undefined): UserProfile | null =>
  user ? { ...user, appType: getConfig().appType } : null;

/**
 * Retrieves active user details by email.
 * Returns null if user not found or is inactive.
 */
export const getUserByEmailService = async (email: string): Promise<UserProfile | null> =>
  withAppType(await getUserByEmailModel(email));

export const getUserByEmailPasswordService = async (
  email: string,
  password: string,
): Promise<UserProfile | null> => withAppType(await getUserByEmailPasswordModel(email, password));

export const addLastLoginService = async (email: string): Promise<void> => {
  await addLastLoginModel(email);
};
