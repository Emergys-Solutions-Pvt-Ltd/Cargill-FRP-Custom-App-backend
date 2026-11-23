import logger from "../../utils/logger.js";
import type { HealthInfo } from "./health.types.js";

export const checkHealthService = (): HealthInfo => {
  logger.debug("Health service: executing health check...");
  return {
    status: "UP",
    timestamp: new Date().toISOString(),
  };
};
