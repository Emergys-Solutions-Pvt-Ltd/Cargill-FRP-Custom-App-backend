import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  checkHealthService,
  checkLivenessService,
  checkReadinessService,
  isAuthConfigured,
  requiredTables,
} from "../../src/modules/health/health.service.js";
import type { HealthDeps } from "../../src/modules/health/health.types.js";

/**
 * /health (and its alias /health/live) is Captain's container probe: it must answer while the DB
 * or S3 is down, or the platform would restart healthy containers for a problem a restart can't
 * fix.
 */
describe("checkLivenessService", () => {
  it("reports ok with the process uptime", () => {
    const live = checkLivenessService();

    assert.equal(live.status, "ok");
    assert.ok(Number.isInteger(live.uptimeSeconds) && live.uptimeSeconds >= 0);
  });
});

/**
 * /api/health pings the database so a load balancer (or a person in the Cargill env, where the DB
 * is reachable only from the deployed app) can tell "app up, DB down" apart from "all good".
 */
describe("checkReadinessService", () => {
  it("reports ok when the database answers", async () => {
    const db = { query: async () => ({ rows: [{ "?column?": 1 }] }) };

    assert.deepEqual(await checkReadinessService(db), { status: "ok", database: "up" });
  });

  it("reports degraded when the database query fails", async () => {
    const db = {
      query: async () => {
        throw new Error("connect ECONNREFUSED");
      },
    };

    assert.deepEqual(await checkReadinessService(db), { status: "degraded", database: "down" });
  });
});

/** /health/details checks everything a request needs: DB, the gold tables, file storage, Azure AD config. */
describe("checkHealthService", () => {
  const TABLES = ["gold.tbl_app_user", "gold.tbl_frp_invoice"];

  /** All dependencies healthy; each test breaks one. `missing` = tables the DB says aren't there. */
  const deps = (overrides: Partial<HealthDeps> = {}, missing: string[] = []): HealthDeps => ({
    db: {
      query: async (sql: string) =>
        sql === "SELECT 1" ? { rows: [{}] } : { rows: missing.map((name) => ({ name })) },
    },
    storage: { driver: "local", ping: async () => {} },
    authConfigured: true,
    requiredTables: TABLES,
    timeoutMs: 1_000,
    ...overrides,
  });

  const statuses = (health: Awaited<ReturnType<typeof checkHealthService>>) =>
    Object.fromEntries(Object.entries(health.checks).map(([name, check]) => [name, check.status]));

  it("reports UP when every check passes", async () => {
    const health = await checkHealthService(deps());

    assert.equal(health.status, "UP");
    assert.deepEqual(statuses(health), {
      database: "UP",
      tables: "UP",
      storage: "UP",
      auth: "UP",
    });
    assert.equal(health.checks.storage.driver, "local");
    assert.ok(Number.isFinite(health.uptimeSeconds));
    assert.ok(!Number.isNaN(Date.parse(health.timestamp)));
  });

  it("reports DEGRADED with the database and tables DOWN when the DB doesn't answer", async () => {
    const db = {
      query: async () => {
        throw new Error("connect ECONNREFUSED");
      },
    };
    const health = await checkHealthService(deps({ db }));

    assert.equal(health.status, "DEGRADED");
    assert.deepEqual(statuses(health), {
      database: "DOWN",
      tables: "DOWN",
      storage: "UP",
      auth: "UP",
    });
  });

  it("marks tables DOWN when a required table is missing or not readable", async () => {
    const health = await checkHealthService(deps({}, ["gold.tbl_frp_invoice"]));

    assert.equal(health.status, "DEGRADED");
    assert.equal(health.checks.database.status, "UP");
    assert.equal(health.checks.tables.status, "DOWN");
  });

  it("asks the database about exactly the required tables", async () => {
    let asked: unknown;
    const db = {
      query: async (_sql: string, values?: unknown[]) => {
        if (values) asked = values;
        return { rows: [] };
      },
    };
    await checkHealthService(deps({ db }));

    assert.deepEqual(asked, [TABLES]);
  });

  it("marks storage DOWN when the storage can't be reached", async () => {
    const storage = {
      driver: "s3" as const,
      ping: async () => {
        throw new Error("AccessDenied");
      },
    };
    const health = await checkHealthService(deps({ storage }));

    assert.equal(health.status, "DEGRADED");
    assert.equal(health.checks.storage.status, "DOWN");
    assert.equal(health.checks.storage.driver, "s3");
  });

  it("marks auth DOWN when Azure AD isn't configured", async () => {
    const health = await checkHealthService(deps({ authConfigured: false }));

    assert.equal(health.status, "DEGRADED");
    assert.equal(health.checks.auth.status, "DOWN");
  });

  it("marks a check DOWN when it doesn't answer in time", async () => {
    const storage = { driver: "s3" as const, ping: () => new Promise<void>(() => {}) };
    const health = await checkHealthService(deps({ storage, timeoutMs: 20 }));

    assert.equal(health.checks.storage.status, "DOWN");
    assert.equal(health.status, "DEGRADED");
  });
});

describe("isAuthConfigured", () => {
  it("needs both the Azure AD tenant and client id", () => {
    assert.equal(isAuthConfigured({ tenantId: "t", clientId: "c", authDevBypass: false }), true);
    assert.equal(isAuthConfigured({ tenantId: "t", clientId: " ", authDevBypass: false }), false);
    assert.equal(
      isAuthConfigured({ tenantId: undefined, clientId: "c", authDevBypass: false }),
      false,
    );
  });

  it("counts the local dev bypass as configured", () => {
    assert.equal(
      isAuthConfigured({ tenantId: undefined, clientId: undefined, authDevBypass: true }),
      true,
    );
  });
});

describe("requiredTables", () => {
  it("covers the users, attachment and all six invoice tables", () => {
    assert.deepEqual([...requiredTables()].sort(), [
      "gold.tbl_app_user",
      "gold.tbl_attachment",
      "gold.tbl_attachment_view_logs",
      "gold.tbl_frp_ccpp",
      "gold.tbl_frp_invoice",
      "gold.tbl_lfp_ccpp",
      "gold.tbl_lfp_invoice",
      "gold.tbl_ros_ccpp",
      "gold.tbl_ros_invoice",
    ]);
  });
});
