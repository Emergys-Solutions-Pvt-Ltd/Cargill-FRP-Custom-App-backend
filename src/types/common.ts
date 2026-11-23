/**
 * Shared primitive types used across modules.
 */

/**
 * External identifier. Endpoints accept either the numeric surrogate key
 * (BIGINT — pg returns it as a string) or the non-guessable GUID.
 */
export type Id = string | number;

/** Shape of every entry in MESSAGES — drives `res.sendResponse`. */
export interface MessageConfig {
  statusCode: number;
  statusFlag: boolean;
  messageText: string;
}

/** Discriminated "soft error" returned by models/services instead of throwing. */
export interface ErrorResult<E extends string = string> {
  error: E;
}

/** Narrowing helper for `T | ErrorResult` unions. */
export const isErrorResult = <E extends string>(value: unknown): value is ErrorResult<E> =>
  typeof value === "object" && value !== null && "error" in value;
