import type { ErrorRequestHandler } from "express";
import { MESSAGES } from "../constants/message.constants.js";
import { isAppError } from "../utils/AppError.js";
import logger from "../utils/logger.js";

/** Global error handler — must be registered last. Express needs the 4-arg signature. */
export const errorHandler: ErrorRequestHandler = (err: unknown, _req, res, _next) => {
  // Operational error (thrown via AppError) — safe to expose message to client
  if (isAppError(err)) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
    });
    return;
  }

  // Unexpected crash — log full stack, never leak internals to client
  logger.error({ err }, "Unhandled error");

  res.status(MESSAGES.internalServerError.statusCode).json({
    success: MESSAGES.internalServerError.statusFlag,
    message: MESSAGES.internalServerError.messageText,
  });
};

export default errorHandler;
