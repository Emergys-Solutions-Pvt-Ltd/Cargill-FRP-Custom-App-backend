import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { logout, updateLanguage, verifyUserAccess } from "./auth.controller.js";
import { updateLanguageSchema } from "./auth.schema.js";

const router: Router = Router();

/** Any FRP user or admin. */
const anyUser = [authenticateJwt, authorize("user", "sysadmin")];

/**
 * @swagger
 * /auth/verify-access:
 *   post:
 *     summary: Verify the SSO token and load the signed-in user's profile
 *     description: >
 *       Call once after sign-in. Stamps the user's last-login time. `role` decides the menu:
 *       `user` sees the three apps, `sysadmin` sees only the Admin panel. No request body.
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Profile of the signed-in user
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Access verified successfully" }
 *                 data: { $ref: '#/components/schemas/UserProfile' }
 *       401:
 *         description: Missing or invalid token, or a token the user has signed out with
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             example: { success: false, message: "Unauthorized Request" }
 *       403:
 *         description: The email isn't an FRP user
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             example: { success: false, message: "Forbidden access" }
 */
router.post("/verify-access", ...anyUser, verifyUserAccess);

/**
 * @swagger
 * /auth/logout:
 *   post:
 *     summary: Sign out — stop the current token from working
 *     description: >
 *       Call when the user signs out, before redirecting to Microsoft's sign-out page. The token sent
 *       with this request is refused (401) from then on, even though it hasn't expired. Other
 *       devices stay signed in, and the user can sign in again straight away. No request body.
 *     tags: [Auth]
 *     responses:
 *       200:
 *         description: Signed out
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Signed out successfully." }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 */
router.post("/logout", ...anyUser, logout);

/**
 * @swagger
 * /auth/update-language:
 *   post:
 *     summary: Save the signed-in user's language (English or Spanish)
 *     description: >
 *       Call when the user switches language. The choice is stored on the user, and
 *       `/auth/verify-access` returns it as `preferredLanguage` at the next sign-in, so it survives
 *       session expiry. Changes labels only: invoice data is always returned as stored.
 *       Any FRP user or admin may call it, for their own account only.
 *     tags: [Auth]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [language]
 *             properties:
 *               language:
 *                 type: string
 *                 enum: [en, es]
 *                 description: Case-insensitive; stored lowercase.
 *           example: { language: "es" }
 *     responses:
 *       200:
 *         description: Language saved
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Language preference saved." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     preferredLanguage: { type: string, enum: [en, es], example: "es" }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/update-language", ...anyUser, validate(updateLanguageSchema), updateLanguage);

export default router;
