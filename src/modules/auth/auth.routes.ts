import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { verifyUserAccess } from "./auth.controller.js";

const router: Router = Router();

/**
 * @swagger
 * /auth/verify-access:
 *   post:
 *     summary: Verify the SSO token and load the signed-in user's profile
 *     description: >
 *       Call once after sign-in. Stamps the user's last-login time. `role` decides the menu:
 *       `user` sees the three apps, `sysadmin` sees only the Admin panel. No request body.
 *     tags: [Auth]
 *     security:
 *       - BearerAuth: []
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
 *         description: Missing or invalid token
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
router.post("/verify-access", authenticateJwt, verifyUserAccess);

export default router;
