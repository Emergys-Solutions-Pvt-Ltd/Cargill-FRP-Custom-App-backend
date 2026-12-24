import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { after, before, beforeEach, describe, it } from "node:test";
import type { Router } from "express";
import jwt from "jsonwebtoken";
import { JwksClient } from "jwks-rsa";
import pg from "pg";

/**
 * Regression tests for the findings of the Blueinfy web application security report (Dec 2026),
 * run over HTTP against the real app, configured like a deployment. Only the edges are replaced:
 * Azure AD's signing keys and the database.
 */
Object.assign(process.env, {
  NODE_ENV: "production",
  AZURE_AD_TENANT_ID: "tenant-1",
  AZURE_AD_CLIENT_ID: "api-1",
  STORAGE_DRIVER: "local",
});
delete process.env.CORS_ORIGINS;
delete process.env.AUTH_DEV_BYPASS;

const { privateKey, publicKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
JwksClient.prototype.getKeys = () =>
  Promise.resolve([
    { ...publicKey.export({ format: "jwk" }), kid: "k1", use: "sig", alg: "RS256" },
  ]);

const USERS: Record<string, { userId: string; userName: string; role: string }> = {
  "admin@cargill.com": { userId: "1", userName: "Admin", role: "sysadmin" },
  "user@cargill.com": { userId: "2", userName: "User", role: "user" },
};
const revoked = new Set<string>();

/** Knows the caller lookup and the sign-out update; any other query means the guards let it in. */
const PAST_GUARDS = "query past the guards";
pg.Pool.prototype.query = ((sql: string, params: string[]) => {
  if (sql.includes(`"tokenRevoked"`)) {
    const user = USERS[params[0]!.toLowerCase()];
    return Promise.resolve({
      rows: user ? [{ ...user, tokenRevoked: revoked.has(params[1]!) }] : [],
    });
  }
  if (sql.includes("jsonb_build_object")) {
    revoked.add(params[1]!);
    return Promise.resolve({ rows: [], rowCount: 1 });
  }
  return Promise.reject(new Error(PAST_GUARDS));
}) as never;
pg.Pool.prototype.connect = (() => Promise.reject(new Error(PAST_GUARDS))) as never;

let issued = 0;
const tokenFor = (email: string, overrides: jwt.SignOptions = {}): string =>
  jwt.sign({ unique_name: email, uti: String(++issued) }, privateKey, {
    algorithm: "RS256",
    keyid: "k1",
    audience: "api://api-1",
    issuer: "https://sts.windows.net/tenant-1/",
    expiresIn: "1h",
    ...overrides,
  });

const INVOICE = "a1B000000000001AAA";
const GUID = "3f2b8c1e-5d47-4a90-9c36-0b7e1f2a4d58";

/** A valid body per endpoint, so a request the guards let in isn't stopped by validation. */
const APP_BODIES: Record<string, object> = {
  "/get-invoices": {},
  "/get-filter-options": { filterKey: "status" },
  "/get-invoice-details": { id: INVOICE },
  "/get-ccpp": { id: INVOICE },
  "/get-email": { id: INVOICE },
  "/get-attachments": { id: INVOICE },
};
const under = (prefix: string, bodies: Record<string, object>): Record<string, object> =>
  Object.fromEntries(Object.entries(bodies).map(([path, body]) => [prefix + path, body]));

const USER_ONLY = {
  ...under("/rso", APP_BODIES),
  ...under("/fp", APP_BODIES),
  ...under("/lfp", APP_BODIES),
  "/attachments/get-link": { attachmentId: "abc" },
  "/attachments/get-download-history": { attachmentId: "abc" },
};
const ADMIN_ONLY = {
  "/rbac/get-users": {},
  "/rbac/add-user": { roleCode: "user", userName: "New", email: "new@cargill.com" },
  "/rbac/edit-user": { userId: GUID, userName: "New" },
  "/rbac/delete-users": { userIds: [GUID] },
};
const ANY_ROLE = {
  "/auth/verify-access": {},
  "/auth/update-language": { language: "es" },
  "/auth/logout": {},
};
/** Open on purpose: probes, and local files, which need a signed link instead of a token. */
const PUBLIC = ["/health/", "/health/live", "/health/details", "/api/health/", "/local-files/"];

let server: Server;
let base: string;
let mounted: string[];

const post = (path: string, token?: string, body: object = {}): Promise<Response> =>
  fetch(base + path, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: JSON.stringify(body),
  });

type Layer = {
  route?: { path: string };
  handle: Router;
  match: (path: string) => boolean;
};

before(async () => {
  const { default: app } = await import("../../src/app.js");
  const { default: apiRouter } = await import("../../src/routes/index.js");
  const prefixes = ["/health", "/api/health", "/auth", "/rbac", "/rso", "/fp", "/lfp"];
  prefixes.push("/attachments", "/local-files");
  mounted = (apiRouter.stack as unknown as Layer[]).flatMap((layer) => {
    const prefix = prefixes.find((p) => layer.match(p));
    assert.ok(prefix, "a router is mounted under a path this test doesn't know");
    return (layer.handle.stack as unknown as Layer[]).map((l) => prefix + l.route!.path);
  });
  await new Promise<void>((resolve) => {
    server = app.listen(0, "127.0.0.1", () => resolve());
  });
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
after(() => {
  server.close();
  server.closeAllConnections();
});
beforeEach(() => revoked.clear());

describe("finding 01: authorization on every endpoint", () => {
  it("lists every mounted endpoint below, so a new one can't be left out", () => {
    const covered = [USER_ONLY, ADMIN_ONLY, ANY_ROLE].flatMap((group) => Object.keys(group));
    assert.deepEqual([...mounted].sort(), [...covered, ...PUBLIC].sort());
  });

  it("refuses every non-public endpoint without a valid token", async () => {
    const otherKey = generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey;
    const forged = jwt.sign({ unique_name: "admin@cargill.com" }, otherKey, {
      algorithm: "RS256",
      keyid: "k1",
      audience: "api://api-1",
      issuer: "https://sts.windows.net/tenant-1/",
    });
    for (const [path, body] of Object.entries({ ...USER_ONLY, ...ADMIN_ONLY, ...ANY_ROLE })) {
      assert.equal((await post(path, undefined, body)).status, 401, `${path} without a token`);
      assert.equal((await post(path, forged, body)).status, 401, `${path} with a forged token`);
    }
  });

  it("refuses expired tokens and tokens for another app or tenant", async () => {
    for (const overrides of [
      { expiresIn: -10 },
      { audience: "api://other" },
      { issuer: "https://sts.windows.net/other/" },
    ]) {
      const token = tokenFor("user@cargill.com", overrides);
      assert.equal((await post("/fp/get-invoices", token)).status, 401, JSON.stringify(overrides));
    }
  });

  it("ignores the dev-bypass header in a deployment", async () => {
    const res = await fetch(`${base}/rbac/get-users`, {
      method: "POST",
      headers: { "X-Dev-User-Email": "admin@cargill.com" },
    });
    assert.equal(res.status, 401);
  });

  it("gives each role only its own endpoints", async () => {
    const admin = tokenFor("admin@cargill.com");
    const user = tokenFor("user@cargill.com");
    const stranger = tokenFor("stranger@cargill.com");
    const check = async (group: Record<string, object>, allowed: string, refused: string) => {
      for (const [path, body] of Object.entries(group)) {
        // 500: got past the guards to the (missing) database.
        assert.equal((await post(path, allowed, body)).status, 500, `${path} for its own role`);
        assert.equal((await post(path, refused, body)).status, 403, `${path} for the other role`);
        assert.equal((await post(path, stranger, body)).status, 403, `${path} for a non-user`);
      }
    };
    await check(USER_ONLY, user, admin);
    await check(ADMIN_ONLY, admin, user);
  });
});

describe("finding 03: signing out ends the session on the server", () => {
  it("refuses the token everywhere after sign-out, but not the user's other tokens", async () => {
    const token = tokenFor("user@cargill.com");
    const other = tokenFor("user@cargill.com");
    assert.equal((await post("/fp/get-invoices", token)).status, 500);
    assert.equal((await post("/auth/logout", token)).status, 200);

    for (const [path, body] of Object.entries({ ...USER_ONLY, ...ANY_ROLE })) {
      assert.equal((await post(path, token, body)).status, 401, path);
    }
    assert.equal((await post("/fp/get-invoices", other)).status, 500);
  });

  it("can't be dodged by altering the signature's unused bits", async () => {
    const token = tokenFor("user@cargill.com");
    assert.equal((await post("/auth/logout", token)).status, 200);
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const twin = token.slice(0, -1) + alphabet[alphabet.indexOf(token.at(-1)!) ^ 1];
    assert.equal((await post("/fp/get-invoices", twin)).status, 401);
  });
});

describe("findings 04, 06, 07, 08: response headers", () => {
  it("forbids caching, on success and on errors", async () => {
    for (const res of [
      await post("/auth/logout", tokenFor("user@cargill.com")),
      await post("/rbac/get-users"),
    ]) {
      assert.equal(res.headers.get("cache-control"), "no-cache, no-store");
      assert.equal(res.headers.get("pragma"), "no-cache");
    }
  });

  it("sends a strict CSP and refuses framing, without naming the server", async () => {
    for (const path of ["/health", "/api-docs/", "/api-docs/oauth2-redirect.html", "/nope"]) {
      const { headers } = await fetch(base + path);
      const csp = headers.get("content-security-policy") ?? "";
      assert.match(csp, /default-src 'none'/, path);
      assert.match(csp, /frame-ancestors 'none'/, path);
      assert.doesNotMatch(csp, /unsafe-|\*/, path);
      assert.equal(headers.get("x-frame-options"), "DENY", path);
      assert.equal(headers.get("x-powered-by"), null, path);
      assert.equal(headers.get("server"), null, path);
    }
  });

  it("keeps Swagger UI's server URL relative, so it works behind the gateway", async () => {
    const init = await (await fetch(`${base}/api-docs/swagger-ui-init.js`)).text();
    assert.match(init, /"servers": \[\s*\{\s*"url": "\.\."/);
  });

  it("allows only the known frontends when CORS_ORIGINS isn't set", async () => {
    const allowedOrigin = async (origin: string) =>
      (await fetch(`${base}/health`, { headers: { Origin: origin } })).headers.get(
        "access-control-allow-origin",
      );
    const frontend = "https://freightprocessing.dev.cglcloud.in";
    assert.equal(await allowedOrigin(frontend), frontend);
    assert.equal(await allowedOrigin("https://evil.example"), null);
  });
});

describe("finding 05: users can be addressed by GUID", () => {
  it("accepts GUIDs and, for now, numeric ids", async () => {
    const { deleteUsersSchema, editUserSchema } =
      await import("../../src/modules/rbac/rbac.validation.js");
    for (const userId of [GUID, GUID.toUpperCase(), 2, "2"]) {
      assert.equal(editUserSchema.validate({ userId, userName: "x" }).error, undefined);
      assert.equal(deleteUsersSchema.validate({ userIds: [userId] }).error, undefined);
    }
    for (const userId of ["abc", -1, `${GUID}'`, ""]) {
      assert.ok(editUserSchema.validate({ userId, userName: "x" }).error, String(userId));
    }
  });
});
