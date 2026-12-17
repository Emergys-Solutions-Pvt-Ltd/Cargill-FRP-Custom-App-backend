import { Router } from "express";
import { getHealth, getLiveness, getReadiness } from "./health.controller.js";

const router: Router = Router();

/**
 * @swagger
 * /health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Liveness probe (process only)
 *     description: >-
 *       200 whenever the Node process can answer a request. Checks nothing else, so the database,
 *       S3 or Azure AD being down doesn't make the platform restart the container. This is the
 *       path Captain's container probe calls. To see whether the app's dependencies are working,
 *       use `/health/details`.
 *     security: []
 *     responses:
 *       200:
 *         description: The process is running
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LivenessResponse'
 */
router.get("/", getLiveness);

/**
 * @swagger
 * /health/live:
 *   get:
 *     tags:
 *       - Health
 *     summary: Liveness probe (alias of /health)
 *     description: >-
 *       Same as `/health`: 200 whenever the Node process can answer a request, nothing else
 *       checked.
 *     security: []
 *     responses:
 *       200:
 *         description: The process is running
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/LivenessResponse'
 */
router.get("/live", getLiveness);

/**
 * @swagger
 * /health/details:
 *   get:
 *     tags:
 *       - Health
 *     summary: Full health check
 *     description: >-
 *       Checks everything a request needs, in parallel, each limited to 5 s:
 *       `database` (PostgreSQL answers `SELECT 1`),
 *       `tables` (the users, attachment and six invoice/CCPP tables exist and the app's DB role
 *       can read them),
 *       `storage` (the local attachments folder is readable, or HeadBucket succeeds on the S3
 *       bucket, which needs s3:ListBucket) and
 *       `auth` (AZURE_AD_TENANT_ID and AZURE_AD_CLIENT_ID are set; no call to Azure).
 *       200 when all are UP, 503 when any is DOWN. Why a check failed goes to the server log, not
 *       the response. Not for a container or load balancer probe: use `/health`, because a
 *       restart can't fix the database or S3.
 *     security: []
 *     responses:
 *       200:
 *         description: Every check is UP
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 *             example:
 *               success: true
 *               message: server running successful !
 *               data:
 *                 status: UP
 *                 timestamp: "2026-12-17T10:00:00.000Z"
 *                 uptimeSeconds: 3600
 *                 checks:
 *                   database: { status: UP, latencyMs: 12 }
 *                   tables: { status: UP, latencyMs: 15 }
 *                   storage: { status: UP, latencyMs: 1, driver: s3 }
 *                   auth: { status: UP }
 *       503:
 *         description: At least one check is DOWN
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/HealthResponse'
 *             example:
 *               success: false
 *               message: "Service is degraded: one or more health checks failed."
 *               data:
 *                 status: DEGRADED
 *                 timestamp: "2026-12-17T10:00:00.000Z"
 *                 uptimeSeconds: 3600
 *                 checks:
 *                   database: { status: UP, latencyMs: 12 }
 *                   tables: { status: DOWN, latencyMs: 14 }
 *                   storage: { status: DOWN, latencyMs: 5000, driver: s3 }
 *                   auth: { status: UP }
 */
router.get("/details", getHealth);

export const readinessRoutes: Router = Router();

/**
 * @swagger
 * /api/health:
 *   get:
 *     tags:
 *       - Health
 *     summary: Health check with database
 *     description: >-
 *       Runs `SELECT 1` against PostgreSQL. 200 when it answers, 503 when it doesn't (the reason
 *       is written to the server log, not the response). The body is plain JSON, without the
 *       usual `success`/`message` envelope. Not for a container liveness probe: use `/health`.
 *     security: []
 *     responses:
 *       200:
 *         description: Service and database are up
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: ok
 *                 database:
 *                   type: string
 *                   example: up
 *       503:
 *         description: Service is up but the database is unreachable
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 status:
 *                   type: string
 *                   example: degraded
 *                 database:
 *                   type: string
 *                   example: down
 */
readinessRoutes.get("/", getReadiness);

export default router;
