/**
 * Operational error — thrown intentionally by app logic.
 * errorHandler distinguishes this from unexpected crashes.
 *
 * @example
 * throw new AppError("Ticket not found", 404);
 * throw new AppError("Insufficient permissions", 403);
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly statusFlag = false;
  /** Known error, not a bug. */
  public readonly isOperational = true;

  /**
   * @param message    Human-readable error message sent to client
   * @param statusCode HTTP status code (default 500)
   */
  constructor(message: string, statusCode = 500) {
    super(message);
    this.name = "AppError";
    this.statusCode = statusCode;

    // Preserve correct stack trace (V8 only)
    Error.captureStackTrace(this, this.constructor);
  }
}

export const isAppError = (err: unknown): err is AppError =>
  err instanceof AppError ||
  (typeof err === "object" &&
    err !== null &&
    (err as { isOperational?: unknown }).isOperational === true);

export default AppError;
