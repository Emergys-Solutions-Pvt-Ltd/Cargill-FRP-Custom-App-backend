import { addLastLoginService, getUserByEmailService } from "./auth.service.js";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";

/**
 * POST /auth/verify-access
 *
 * Called once by the frontend after SSO login.
 * Reads email from the JWT (set by authenticateJwt middleware).
 * Looks up user in app_user — returns profile, or 403 if not found/inactive.
 *
 * No body params required. Email comes from JWT payload (req.user.email).
 */
export const verifyUserAccess = asyncWrapper(async (req, res) => {
  const email = req.user?.email;
  if (!email) {
    return res.sendResponse(MESSAGES.unauthorized);
  }

  const user = await getUserByEmailService(email);

  if (!user) {
    return res.sendResponse(MESSAGES.forbidden);
  }
  await addLastLoginService(email);

  return res.sendResponse(MESSAGES.accessVerified, user);
});
