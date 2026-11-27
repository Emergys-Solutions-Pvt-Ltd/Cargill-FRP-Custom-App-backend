import pg from "pg";
import { getConfig } from "./env.config.js";
import logger from "../utils/logger.js";

const { Pool, types } = pg;

// TIMESTAMP WITHOUT TIME ZONE (OID 1114) — interpret stored values as UTC.
types.setTypeParser(1114, (value: string) => new Date(`${value}Z`));

let pool: pg.Pool | undefined;

/** Lazy-init: pool is created on first call, after loadConfig() has run. */
export const getPool = (): pg.Pool => {
  if (!pool) {
    const config = getConfig();
    pool = new Pool({
      host: config.db.host,
      port: Number(config.db.port),
      user: config.db.user,
      password: config.db.password,
      database: config.db.database,
      ssl: config.db.ssl ? { rejectUnauthorized: false } : false,
      max: config.db.poolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
      ...(config.db.statementTimeoutMs ? { statement_timeout: config.db.statementTimeoutMs } : {}),
    });

    pool.on("error", (err) => {
      logger.fatal({ err }, "Unexpected error on idle DB client");
      process.exit(1);
    });
  }
  return pool;
};

export const checkConnection = async (): Promise<void> => {
  try {
    logger.info("Connecting to database...");
    const client = await getPool().connect();
    logger.info("Database connected successfully.");
    client.release();
  } catch (err) {
    logger.error({ err }, "Failed to connect to database");
  }
};

/** Gracefully drains the pool (used on shutdown). */
export const closePool = async (): Promise<void> => {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
};

export default getPool;
