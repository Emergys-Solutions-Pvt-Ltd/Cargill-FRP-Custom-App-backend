import type { StorageDriver } from "../../config/env.config.js";
import type { FileStorage } from "../../utils/storage/index.js";

export type CheckStatus = "UP" | "DOWN";

export interface CheckResult {
  status: CheckStatus;
  /** How long the check took. */
  latencyMs: number;
}

/** `data` of GET /health/details. `status` is UP only when every check is UP. */
export interface HealthInfo {
  status: "UP" | "DEGRADED";
  timestamp: string;
  uptimeSeconds: number;
  checks: {
    /** PostgreSQL answers `SELECT 1`. */
    database: CheckResult;
    /** Every table the API reads exists and is readable by the app's DB role. */
    tables: CheckResult;
    /** The attachment storage (local folder or S3 bucket) can be reached. */
    storage: CheckResult & { driver: StorageDriver };
    /** Azure AD tenant and client id are set (config only, no call to Azure). */
    auth: { status: CheckStatus };
  };
}

/** Body of GET /health and GET /health/live: the process answers. Nothing else is checked. */
export interface LivenessInfo {
  status: "ok";
  uptimeSeconds: number;
}

/** Body of GET /api/health: the app is up; `database` says whether PostgreSQL answers. */
export type ReadinessInfo =
  { status: "ok"; database: "up" } | { status: "degraded"; database: "down" };

/** The part of a pg Pool the health checks need, so tests can pass a fake. */
export interface Queryable {
  query: (sql: string, values?: unknown[]) => Promise<{ rows: unknown[] }>;
}

/** What /health/details checks, injectable for tests. */
export interface HealthDeps {
  db: Queryable;
  storage: Pick<FileStorage, "driver" | "ping">;
  authConfigured: boolean;
  /** `schema.table` names. */
  requiredTables: readonly string[];
  /** Per-check limit; a slower check counts as DOWN. */
  timeoutMs: number;
}

export interface HealthQuery {
  format: "json" | "text";
}
