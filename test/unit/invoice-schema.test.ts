import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { ObjectSchema, ValidationOptions } from "joi";
import { FP_APP } from "../../src/modules/fp/fp.fields.js";
import { fpSchemas } from "../../src/modules/fp/fp.schema.js";
import { lfpSchemas } from "../../src/modules/lfp/lfp.schema.js";
import { updateLanguageSchema } from "../../src/modules/auth/auth.schema.js";
import { editUserSchema, getUsersSchema } from "../../src/modules/rbac/rbac.validation.js";

/** Same options as src/middlewares/validate.middleware.ts. */
const OPTIONS: ValidationOptions = { abortEarly: false, stripUnknown: true, convert: true };

const check = (schema: ObjectSchema, value: unknown) => schema.validate(value, OPTIONS);

const errorPaths = (schema: ObjectSchema, value: unknown): string[] =>
  (check(schema, value).error?.details ?? []).map((d) => d.path.join("."));

describe("landing list schema", () => {
  it("applies defaults", () => {
    const { value, error } = check(fpSchemas.list, {});
    assert.equal(error, undefined);
    assert.deepEqual(value, { page: 1, pageSize: 10, sort: [] });
  });

  it("accepts every filter, a single string for a multi-select, and case-insensitive sort dir", () => {
    const { value, error } = check(fpSchemas.list, {
      status: "Settled",
      stage: ["Approved"],
      receptionDateFrom: "2026-07-01",
      receptionDateTo: "2026-07-01",
      sort: [{ col: "vendorName", dir: "DESC" }],
    });
    assert.equal(error, undefined);
    assert.deepEqual(value.status, ["Settled"]);
    assert.deepEqual(value.sort, [{ col: "vendorName", dir: "desc" }]);
    // Dates stay YYYY-MM-DD strings (isoDate() would turn them into midnight-UTC timestamps).
    assert.equal(value.receptionDateTo, "2026-07-01");
  });

  it("rejects a misspelled filter instead of ignoring it", () => {
    assert.deepEqual(errorPaths(fpSchemas.list, { statuss: ["Settled"] }), ["statuss"]);
  });

  it("rejects a filter from another app", () => {
    // countryBusiness is a LATAM filter, not a Freight Processing one.
    assert.deepEqual(errorPaths(fpSchemas.list, { countryBusiness: ["x"] }), ["countryBusiness"]);
    assert.equal(check(lfpSchemas.list, { countryBusiness: ["x"] }).error, undefined);
  });

  it("rejects an unknown sort column or direction", () => {
    assert.deepEqual(errorPaths(fpSchemas.list, { sort: [{ col: "__proto__", dir: "asc" }] }), [
      "sort.0.col",
    ]);
    assert.deepEqual(errorPaths(fpSchemas.list, { sort: [{ col: "id", dir: "asc" }] }), [
      "sort.0.col",
    ]);
    assert.deepEqual(errorPaths(fpSchemas.list, { sort: [{ col: "cuit", dir: "up" }] }), [
      "sort.0.dir",
    ]);
  });

  it("rejects malformed, impossible and reversed dates", () => {
    assert.deepEqual(errorPaths(fpSchemas.list, { invoiceDateFrom: "01/07/2026" }), [
      "invoiceDateFrom",
    ]);
    assert.deepEqual(errorPaths(fpSchemas.list, { invoiceDateFrom: "2026-02-30" }), [
      "invoiceDateFrom",
    ]);
    assert.deepEqual(
      errorPaths(fpSchemas.list, { invoiceDateFrom: "2026-08-01", invoiceDateTo: "2026-07-01" }),
      ["invoiceDateTo"],
    );
  });

  it("caps page size", () => {
    assert.deepEqual(errorPaths(fpSchemas.list, { pageSize: 101 }), ["pageSize"]);
  });
});

describe("filter options schema", () => {
  it("needs a multi-select filterKey", () => {
    assert.deepEqual(errorPaths(fpSchemas.filterOptions, {}), ["filterKey"]);
    assert.deepEqual(errorPaths(fpSchemas.filterOptions, { filterKey: "invoiceDate" }), [
      "filterKey",
    ]);
    for (const key of FP_APP.multiFilterKeys) {
      assert.equal(check(fpSchemas.filterOptions, { filterKey: key }).error, undefined);
    }
  });

  it("doesn't take paging or sort", () => {
    assert.deepEqual(errorPaths(fpSchemas.filterOptions, { filterKey: "status", page: 2 }), [
      "page",
    ]);
  });
});

describe("record id schemas", () => {
  it("accepts 15/18-character ids and rejects anything else", () => {
    assert.equal(check(fpSchemas.invoiceId, { id: "a0FRP0000000000001" }).error, undefined);
    assert.deepEqual(errorPaths(fpSchemas.invoiceId, { id: "a0FRP' OR '1'='1" }), ["id"]);
    assert.deepEqual(errorPaths(fpSchemas.invoiceId, {}), ["id"]);
  });

  it("defaults the CCPP page size to 8", () => {
    assert.equal(check(fpSchemas.ccpp, { id: "a0FRP0000000000001" }).value.pageSize, 8);
  });
});

describe("admin schemas", () => {
  it("rejects an unknown filter on get-users", () => {
    assert.deepEqual(errorPaths(getUsersSchema, { app: "fp" }), ["app"]);
  });

  it("accepts role and email on edit-user, stored lowercase", () => {
    const { value, error } = check(editUserSchema, {
      userId: 2,
      roleCode: "SysAdmin",
      email: " Guido.Paladino@Cargill.com ",
    });
    assert.equal(error, undefined);
    assert.deepEqual(value, {
      userId: 2,
      roleCode: "sysadmin",
      email: "guido.paladino@cargill.com",
    });
  });

  it("rejects an unknown role, an empty email and an edit with nothing to change", () => {
    assert.deepEqual(errorPaths(editUserSchema, { userId: 2, roleCode: "superuser" }), [
      "roleCode",
    ]);
    assert.deepEqual(errorPaths(editUserSchema, { userId: 2, email: "" }), ["email"]);
    assert.ok(check(editUserSchema, { userId: 2 }).error);
  });
});

describe("language schema", () => {
  it("accepts en and es in any case and stores them lowercase", () => {
    for (const [sent, stored] of [
      ["es", "es"],
      [" EN ", "en"],
    ]) {
      const { value, error } = check(updateLanguageSchema, { language: sent });
      assert.equal(error, undefined);
      assert.deepEqual(value, { language: stored });
    }
  });

  it("rejects a missing, empty or unsupported language", () => {
    // An empty string fails both "not empty" and "must be en/es", so compare the distinct paths.
    for (const body of [{}, { language: "" }, { language: "pt" }]) {
      assert.deepEqual([...new Set(errorPaths(updateLanguageSchema, body))], ["language"]);
    }
  });
});
