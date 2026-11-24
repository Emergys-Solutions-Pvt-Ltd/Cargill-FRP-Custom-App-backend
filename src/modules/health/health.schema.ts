import Joi from "joi";
import type { HealthQuery } from "./health.types.js";

/**
 * Example schema — demonstrates the pattern for all modules.
 *
 * Usage in routes:
 *   import { validate } from "../../middlewares/validate.middleware.js";
 *   import { healthQuerySchema } from "./health.schema.js";
 *   router.get("/", validate(healthQuerySchema, "query"), getHealth);
 */
export const healthQuerySchema = Joi.object<HealthQuery>({
  // example optional query param; extend as needed
  format: Joi.string().valid("json", "text").default("json"),
});
