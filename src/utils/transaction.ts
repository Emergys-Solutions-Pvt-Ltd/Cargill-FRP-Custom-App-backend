import type { PoolClient } from "pg";
import getPool from "../config/db.js";
import { isErrorResult } from "../types/common.js";

/**
 * Runs `fn` inside a BEGIN/COMMIT block on a dedicated pool client.
 *
 * - Returns an `ErrorResult` (`{ error }`) → ROLLBACK (business-rule rejection).
 * - Returns anything else              → COMMIT.
 * - Throws                              → ROLLBACK and rethrow.
 *
 * The client is always released.
 */
export const withTransaction = async <T>(fn: (client: PoolClient) => Promise<T>): Promise<T> => {
  const client = await getPool().connect();
  try {
    await client.query("BEGIN");
    const result = await fn(client);
    await client.query(isErrorResult(result) ? "ROLLBACK" : "COMMIT");
    return result;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
};
