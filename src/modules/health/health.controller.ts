import {
  checkHealthService,
  checkLivenessService,
  checkReadinessService,
} from "./health.service.js";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";

/** GET /health/details: 200 when every check is UP, 503 otherwise; the per-check report is in `data` either way. */
export const getHealth = asyncWrapper(async (_req, res) => {
  const health = await checkHealthService();
  const message = health.status === "UP" ? MESSAGES.healthCheck : MESSAGES.healthDegraded;
  return res.sendResponse(message, health);
});

/** GET /health and /health/live: always 200 while the process can answer. Plain body, like /api/health. */
export const getLiveness = asyncWrapper((_req, res) => res.json(checkLivenessService()));

/** Plain body (no sendResponse envelope): probes read the status code, people read the body. */
export const getReadiness = asyncWrapper(async (_req, res) => {
  const readiness = await checkReadinessService();
  return res.status(readiness.database === "up" ? 200 : 503).json(readiness);
});
