import { getPool } from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { AppConfig } from "../../config/env.config.js";
import {
  ATTACHMENT_LOG_TABLE,
  ATTACHMENT_TABLE,
  appUserTable,
  goldTable,
} from "../../config/tables.js";
import logger from "../../utils/logger.js";
import { getFileStorage } from "../../utils/storage/index.js";
import { FP_APP } from "../fp/fp.fields.js";
import { LFP_APP } from "../lfp/lfp.fields.js";
import { RSO_APP } from "../rso/rso.fields.js";
import type {
  CheckResult,
  CheckStatus,
  HealthDeps,
  HealthInfo,
  LivenessInfo,
  Queryable,
  ReadinessInfo,
} from "./health.types.js";

/** For Captain's container probe (GET /health): answers as long as the process does, whatever the DB or S3 says. */
export const checkLivenessService = (): LivenessInfo => ({
  status: "ok",
  uptimeSeconds: Math.round(process.uptime()),
});

/** Below the DB pool's 10 s connection timeout, so /health/details answers before a caller gives up. */
const HEALTH_CHECK_TIMEOUT_MS = 5_000;

/** Names from $1 that don't exist, or that the app's DB role can't SELECT from. */
const UNREADABLE_TABLES_SQL = `
  SELECT name
  FROM unnest($1::text[]) AS t(name)
  WHERE to_regclass(name) IS NULL OR NOT has_table_privilege(to_regclass(name), 'SELECT')`;

/** Every table the API reads: users, attachments and each app's invoice and CCPP tables. */
export const requiredTables = (): string[] => [
  appUserTable(),
  goldTable(ATTACHMENT_TABLE),
  goldTable(ATTACHMENT_LOG_TABLE),
  ...[RSO_APP, FP_APP, LFP_APP].flatMap((app) => [
    goldTable(app.tables.invoice),
    goldTable(app.tables.ccpp),
  ]),
];

/** Azure AD sign-in needs the tenant and client id; the local dev bypass needs neither. */
export const isAuthConfigured = ({
  tenantId,
  clientId,
  authDevBypass,
}: Pick<AppConfig, "tenantId" | "clientId" | "authDevBypass">): boolean =>
  authDevBypass || Boolean(tenantId?.trim() && clientId?.trim());

const withTimeout = <T>(promise: Promise<T>, ms: number): Promise<T> => {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
};

/** UP if `check` resolves in time. The reason for a DOWN goes to the log, never the response. */
const runCheck = async (
  name: string,
  check: () => Promise<void>,
  timeoutMs: number,
): Promise<CheckResult> => {
  const started = performance.now();
  let status: CheckStatus = "UP";
  try {
    await withTimeout(check(), timeoutMs);
  } catch (err) {
    status = "DOWN";
    logger.warn({ err }, `Health check: ${name} is down`);
  }
  return { status, latencyMs: Math.round(performance.now() - started) };
};

const defaultDeps = (): HealthDeps => ({
  db: getPool(),
  storage: getFileStorage(),
  authConfigured: isAuthConfigured(getConfig()),
  requiredTables: requiredTables(),
  timeoutMs: HEALTH_CHECK_TIMEOUT_MS,
});

/** Runs every check in parallel. The app is UP only if all of them are. */
export const checkHealthService = async (deps: HealthDeps = defaultDeps()): Promise<HealthInfo> => {
  logger.debug("Health service: executing health check...");
  const { db, storage, timeoutMs } = deps;

  const [database, tables, storageCheck] = await Promise.all([
    runCheck(
      "database",
      async () => {
        await db.query("SELECT 1");
      },
      timeoutMs,
    ),
    runCheck(
      "tables",
      async () => {
        const { rows } = await db.query(UNREADABLE_TABLES_SQL, [deps.requiredTables]);
        const unreadable = (rows as { name: string }[]).map((row) => row.name);
        if (unreadable.length > 0) {
          throw new Error(`missing or not readable: ${unreadable.join(", ")}`);
        }
      },
      timeoutMs,
    ),
    runCheck("storage", () => storage.ping(), timeoutMs),
  ]);

  if (!deps.authConfigured) {
    logger.warn("Health check: auth is down (AZURE_AD_TENANT_ID or AZURE_AD_CLIENT_ID not set)");
  }

  const checks: HealthInfo["checks"] = {
    database,
    tables,
    storage: { ...storageCheck, driver: storage.driver },
    auth: { status: deps.authConfigured ? "UP" : "DOWN" },
  };

  return {
    status: Object.values(checks).every((check) => check.status === "UP") ? "UP" : "DEGRADED",
    timestamp: new Date().toISOString(),
    uptimeSeconds: Math.round(process.uptime()),
    checks,
  };
};

/** Pings the database. The error is logged, never returned: the endpoint is unauthenticated. */
export const checkReadinessService = async (db: Queryable = getPool()): Promise<ReadinessInfo> => {
  try {
    await db.query("SELECT 1");
    return { status: "ok", database: "up" };
  } catch (err) {
    logger.warn({ err }, "Health check: database is unreachable");
    return { status: "degraded", database: "down" };
  }
};
