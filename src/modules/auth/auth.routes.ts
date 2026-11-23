import { Router } from "express";
import { verifyUserAccess } from "./auth.controller.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";

const router: Router = Router();

/**
 * POST /api/v1/auth/verify-access
 * Protected. No body needed — email read from JWT.
 * Frontend calls this once after SSO login to load user context.
 *
 * @swagger
 * /auth/verify-access:
 *   post:
 *     summary: Verify SSO token and load user context
 *     tags: [Auth]
 *     security:
 *       - bearerAuth: []
 *     responses:
 *       200:
 *         description: User context loaded
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post("/verify-access", authenticateJwt, verifyUserAccess);

export default router;
