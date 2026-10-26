import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { Router } from 'express';
import invoicesRoutes from '../../src/modules/invoices/invoices.routes.js';
import invoiceAppRoutes from '../../src/modules/invoices/invoices.app-routes.js';
import lookupsRoutes from '../../src/modules/lookups/lookups.routes.js';
import appConfigRoutes from '../../src/modules/app-config/app-config.routes.js';
import usersRoutes from '../../src/modules/users/users.routes.js';

/**
 * Freight Processing only reads invoices and statuses; the only writes left are access control
 * (Users and Team Assignment). Guards against a write endpoint being copied back from Invoice Processing.
 */
type Layer = { route?: { path: string; methods: Record<string, boolean> } };

const endpoints = (router: Router) =>
  (router.stack as Layer[])
    .filter((layer) => layer.route)
    .flatMap((layer) => Object.keys(layer.route!.methods).map((m) => `${m.toUpperCase()} ${layer.route!.path}`))
    .sort();

describe('Read-only API surface', () => {
  for (const [name, router] of Object.entries({ invoicesRoutes, invoiceAppRoutes, lookupsRoutes })) {
    it(`${name} exposes GET endpoints only`, () => {
      const routes = endpoints(router);
      assert.ok(routes.length > 0);
      assert.deepEqual(routes.filter((r) => !r.startsWith('GET ')), []);
    });
  }

  it('team membership stays editable', () => {
    assert.deepEqual(endpoints(appConfigRoutes), ['DELETE /members', 'GET /', 'POST /members']);
  });

  it('user access management stays editable', () => {
    assert.deepEqual(endpoints(usersRoutes), ['DELETE /:id', 'GET /', 'PATCH /:id/status', 'POST /', 'PUT /:id']);
  });
});
