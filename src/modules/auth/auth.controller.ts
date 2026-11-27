import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { verifyAccessService } from "./auth.service.js";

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
