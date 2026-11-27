import type { ErrorRequestHandler } from "express";
import { MESSAGES } from "../constants/message.constants.js";
import type { MessageConfig } from "../types/common.js";
import { isAppError } from "../utils/AppError.js";
import logger from "../utils/logger.js";

/** PostgreSQL SQLSTATEs that mean "the request was fine, the data or the DB said no". */
const PG_ERRORS: ReadonlyMap<string, MessageConfig> = new Map<string, MessageConfig>([
  ["23505", MESSAGES.conflict], // unique_violation
  ["57014", MESSAGES.serviceUnavailable], // query_canceled (statement_timeout)
]);

const send = (res: Parameters<ErrorRequestHandler>[2], message: MessageConfig): void => {
  res
    .status(message.statusCode)
    .json({ success: message.statusFlag, message: message.messageText });
};

/**
 * Client errors raised by body-parser (malformed JSON, body too large, …) carry an HTTP `status`
 * and `expose: true`. Returns that status, or undefined for anything else.
 */
const clientErrorStatus = (err: unknown): number | undefined => {
  if (typeof err !== "object" || err === null) return undefined;
  const { status, expose } = err as { status?: unknown; expose?: unknown };
  return expose === true && typeof status === "number" && status >= 400 && status < 500
    ? status
    : undefined;
};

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

  const clientStatus = clientErrorStatus(err);
  if (clientStatus !== undefined) {
    send(res, clientStatus === 413 ? MESSAGES.payloadTooLarge : MESSAGES.badRequest);
    return;
  }

  const sqlState = (err as { code?: unknown } | null)?.code;
  const pgMessage = typeof sqlState === "string" ? PG_ERRORS.get(sqlState) : undefined;
  if (pgMessage) {
    logger.warn({ err }, "Database rejected the request");
    send(res, pgMessage);
    return;
  }

  // Unexpected crash — log full stack, never leak internals to client
  logger.error({ err }, "Unhandled error");
  send(res, MESSAGES.internalServerError);
};

export default errorHandler;
