import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { logoutService, updateLanguageService, verifyAccessService } from "./auth.service.js";
import type { UpdateLanguageBody } from "./auth.types.js";

/**
 * POST /auth/verify-access
 *
 * Called once by the frontend after SSO login. Reads the email from the token (req.user.email),
 * returns the user's profile and role (the frontend shows the three apps to `user` and only the
 * Admin panel to `sysadmin`), or 403 if the email isn't an FRP user. No body.
 */
export const verifyUserAccess = asyncWrapper(async (req, res) => {
  const email = req.user?.email;
  if (!email) return res.sendResponse(MESSAGES.unauthorized);

  const user = await verifyAccessService(email);
  if (!user) return res.sendResponse(MESSAGES.forbidden);

  return res.sendResponse(MESSAGES.accessVerified, user);
});

/**
 * POST /auth/logout
 *
 * Called by the frontend just before it signs out of Microsoft. Azure AD can't take back an access
 * token it has issued, so without this a copied token would keep working until it expires. No body.
 */
export const logout = asyncWrapper(async (req, res) => {
  const { userId, tokenId, exp } = req.user ?? {};
  if (!userId) return res.sendResponse(MESSAGES.unauthorized);

  // There is no token to revoke when signed in with the dev-bypass header.
  if (tokenId) await logoutService(userId, tokenId, exp ?? Number.MAX_SAFE_INTEGER);
  return res.sendResponse(MESSAGES.loggedOut);
});

/**
 * POST /auth/update-language
 * Body: { language: "en" | "es" } — saves the caller's own language, restored at the next sign-in.
 */
export const updateLanguage = asyncWrapper<ParamsDictionary, unknown, UpdateLanguageBody>(
  async (req, res) => {
    const userId = req.user?.userId;
    if (!userId) return res.sendResponse(MESSAGES.unauthorized);

    const saved = await updateLanguageService(userId, req.body.language);
    if (!saved) return res.sendResponse(MESSAGES.forbidden);

    return res.sendResponse(MESSAGES.languageUpdated, saved);
  },
);
