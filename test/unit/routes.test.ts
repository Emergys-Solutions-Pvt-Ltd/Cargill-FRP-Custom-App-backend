import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { Router } from "express";
import { swaggerSpec } from "../../src/config/swagger.js";
import { MESSAGES } from "../../src/constants/message.constants.js";
import attachmentsRoutes from "../../src/modules/attachments/attachments.routes.js";
import authRoutes from "../../src/modules/auth/auth.routes.js";
import fpRoutes from "../../src/modules/fp/fp.routes.js";
import healthRoutes, { readinessRoutes } from "../../src/modules/health/health.routes.js";
import lfpRoutes from "../../src/modules/lfp/lfp.routes.js";
import rbacRoutes from "../../src/modules/rbac/rbac.routes.js";
import rsoRoutes from "../../src/modules/rso/rso.routes.js";

/**
 * FRP is a read-only archive: the apps and attachments expose read endpoints only (POST with a
 * JSON body, by convention), and the only writes are Admin user management, each user's own
 * language and signing out. Guards against a write endpoint creeping into an app module, and against an endpoint
 * without Swagger docs.
 */

type Layer = { route?: { path: string; methods: Record<string, boolean> } };

const endpoints = (router: Router): string[] =>
  (router.stack as Layer[])
    .filter((layer) => layer.route)
    .flatMap((layer) =>
      Object.keys(layer.route!.methods).map((m) => `${m.toUpperCase()} ${layer.route!.path}`),
    )
    .sort();

const APP_ENDPOINTS = [
  "POST /get-attachments",
  "POST /get-ccpp",
  "POST /get-email",
  "POST /get-filter-options",
  "POST /get-invoice-details",
  "POST /get-invoices",
];

const MOUNTED: Record<string, Router> = {
  "/rso": rsoRoutes,
  "/fp": fpRoutes,
  "/lfp": lfpRoutes,
  "/attachments": attachmentsRoutes,
  "/rbac": rbacRoutes,
  "/auth": authRoutes,
  "/health": healthRoutes,
  "/api/health": readinessRoutes,
};

describe("API surface", () => {
  for (const [name, router] of Object.entries({ rsoRoutes, fpRoutes, lfpRoutes })) {
    it(`${name} exposes exactly the six read endpoints`, () => {
      assert.deepEqual(endpoints(router), APP_ENDPOINTS);
    });
  }

  it("attachments expose only the link and the history", () => {
    assert.deepEqual(endpoints(attachmentsRoutes), [
      "POST /get-download-history",
      "POST /get-link",
    ]);
  });

  it("admin exposes exactly the four user-management endpoints", () => {
    assert.deepEqual(endpoints(rbacRoutes), [
      "POST /add-user",
      "POST /delete-users",
      "POST /edit-user",
      "POST /get-users",
    ]);
  });

  it("auth exposes sign-in, sign-out and the user's own language, nothing else", () => {
    assert.deepEqual(endpoints(authRoutes), [
      "POST /logout",
      "POST /update-language",
      "POST /verify-access",
    ]);
  });

  it("health exposes only GET probes: liveness (and its alias), full check and DB readiness", () => {
    assert.deepEqual(endpoints(healthRoutes), ["GET /", "GET /details", "GET /live"]);
    assert.deepEqual(endpoints(readinessRoutes), ["GET /"]);
  });
});

describe("Swagger", () => {
  const spec = swaggerSpec as {
    paths: Record<string, Record<string, unknown>>;
    components: Record<string, Record<string, unknown>>;
  };

  it("documents every mounted endpoint", () => {
    for (const [prefix, router] of Object.entries(MOUNTED)) {
      for (const endpoint of endpoints(router)) {
        const [method, path] = endpoint.split(" ") as [string, string];
        const fullPath = path === "/" ? prefix : `${prefix}${path}`;
        assert.ok(
          spec.paths[fullPath]?.[method.toLowerCase()],
          `${method} ${fullPath} has no @swagger block`,
        );
      }
    }
  });

  it("shows only messages the API really sends in error examples", () => {
    const sent = new Set<string>(Object.values(MESSAGES).map((config) => config.messageText));
    const shown: string[] = [];
    const collect = (node: unknown): void => {
      if (Array.isArray(node)) return node.forEach(collect);
      if (!node || typeof node !== "object") return;
      const { success, message } = node as { success?: unknown; message?: unknown };
      if (success === false && typeof message === "string") shown.push(message);
      Object.values(node).forEach(collect);
    };
    collect(spec);

    assert.ok(shown.length > 0);
    for (const message of shown) assert.ok(sent.has(message), `not in MESSAGES: "${message}"`);
  });

  it("resolves every $ref", () => {
    const refs = JSON.stringify(spec).match(/"#\/components\/[^"]+"/g) ?? [];
    assert.ok(refs.length > 0);
    for (const ref of new Set(refs)) {
      const [, , section, name] = JSON.parse(ref).split("/") as string[];
      assert.ok(spec.components[section!]?.[name!], `unresolved ${ref}`);
    }
  });
});
