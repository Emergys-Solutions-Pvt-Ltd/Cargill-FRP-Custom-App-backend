import type { RequestHandler } from "express";
import type { ObjectSchema, ValidationErrorItem, ValidationOptions } from "joi";
import { MESSAGES } from "../constants/message.constants.js";

type ValidationTarget = "body" | "query" | "params";

/**
 * Joi validation options applied globally across all schemas.
 * - abortEarly: false  → collect ALL errors, not just first
 * - stripUnknown: true → silently drop any key not in schema (body + query)
 * - convert: true      → coerce types (string "1" → number 1, etc.)
 */
const JOI_OPTIONS: ValidationOptions = {
  abortEarly: false,
  stripUnknown: true,
  convert: true,
};

/**
 * Formats Joi error details into a field-keyed object.
 * e.g. { email: "email is required", age: "age must be a number" }
 */
const formatErrors = (details: ValidationErrorItem[]): Record<string, string> =>
  details.reduce<Record<string, string>>((acc, { path, message }) => {
    acc[path.join(".")] = message.replace(/['"]/g, ""); // strip Joi quote decorators
    return acc;
  }, {});

/**
 * Factory — returns Express middleware that validates `req[target]` against `schema`
 * and replaces it with the stripped + coerced value.
 *
 * @example
 * router.post("/get-invoices", validate(fpListSchema), getInvoices);
 */
export const validate = (
  schema: ObjectSchema,
  target: ValidationTarget = "body",
): RequestHandler => {
  return (req, res, next) => {
    // Express 5 leaves req.body undefined when the request has no JSON body/content type;
    // validate an empty object so required keys are reported instead of the handler crashing.
    const { error, value } = schema.validate(req[target] ?? {}, JOI_OPTIONS);

    if (error) {
      res.status(MESSAGES.validationError.statusCode).json({
        success: MESSAGES.validationError.statusFlag,
        message: MESSAGES.validationError.messageText,
        errors: formatErrors(error.details),
      });
      return;
    }

    // Express 5 defines req.query as a getter-only property, so use defineProperty.
    Object.defineProperty(req, target, {
      value,
      writable: true,
      enumerable: true,
      configurable: true,
    });

    next();
  };
};
