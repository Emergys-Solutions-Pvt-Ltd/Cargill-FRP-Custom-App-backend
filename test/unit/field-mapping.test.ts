import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { APP_LANGUAGES, PREFERRED_LANGUAGE_COLUMN } from "../../src/modules/auth/auth.types.js";
import { FP_APP } from "../../src/modules/fp/fp.fields.js";
import { SEARCH_VECTOR } from "../../src/modules/invoice-common/invoice-common.sql.js";
import type {
  FieldType,
  InvoiceApp,
} from "../../src/modules/invoice-common/invoice-common.types.js";
import { LFP_APP } from "../../src/modules/lfp/lfp.fields.js";
import { RSO_APP } from "../../src/modules/rso/rso.fields.js";

/**
 * Every column an app definition uses must exist in frp_ddl.sql, in the right table, with the type
 * the definition declares. Catches typos and FP-vs-LATAM type differences (e.g. VARCHAR vs DATE)
 * before they reach a database.
 */

const DDL = readFileSync(new URL("../../db/init/01_frp_ddl.sql", import.meta.url), "utf8");

const fieldTypeOf = (ddlType: string): FieldType | undefined => {
  const t = ddlType.toLowerCase();
  if (/^(varchar|text|character varying)/.test(t)) return "text";
  if (/^(integer|int4|int\b)/.test(t)) return "integer";
  if (/^(bigint|int8|bigserial)/.test(t)) return "bigint";
  if (/^double precision/.test(t)) return "number";
  if (/^numeric/.test(t)) return "numeric";
  if (/^(boolean|bool)\b/.test(t)) return "boolean";
  if (/^date\b/.test(t)) return "date";
  if (/^timestamp/.test(t)) return "timestamp";
  return undefined;
};

/** table → column → declared type, from the CREATE TABLE statements. */
const tables = new Map<string, Map<string, FieldType | undefined>>();
for (const match of DDL.matchAll(
  /CREATE TABLE (?:IF NOT EXISTS )?gold\.(\w+)\s*\(([\s\S]*?)\n\);/g,
)) {
  const columns = new Map<string, FieldType | undefined>();
  for (const line of match[2]!.split("\n")) {
    const col = /^\s*(col_\w+)\s+(.+?),?\s*$/.exec(line);
    if (col) columns.set(col[1]!, fieldTypeOf(col[2]!));
  }
  tables.set(match[1]!, columns);
}

const expectColumn = (table: string, column: string, type: FieldType | "any", where: string) => {
  const columns = tables.get(table);
  assert.ok(columns, `table ${table} not in frp_ddl.sql`);
  assert.ok(columns.has(column), `${where}: ${table}.${column} not in frp_ddl.sql`);
  if (type !== "any") {
    assert.equal(columns.get(column), type, `${where}: ${table}.${column} type`);
  }
};

describe("frp_ddl.sql parsing", () => {
  it("finds the six app tables", () => {
    for (const t of [
      "tbl_ros_invoice",
      "tbl_ros_ccpp",
      "tbl_frp_invoice",
      "tbl_frp_ccpp",
      "tbl_lfp_invoice",
      "tbl_lfp_ccpp",
    ]) {
      assert.ok((tables.get(t)?.size ?? 0) > 50, t);
    }
  });
});

describe("landing CUIT", () => {
  // col_bmcrf_cuit__c also exists and is text, so the DDL checks below can't catch a mix-up.
  for (const app of [RSO_APP, FP_APP] as InvoiceApp[]) {
    it(`${app.code} reads the formula column`, () => {
      const cuit = app.listFields.find((f) => f.key === "cuit");
      assert.equal(cuit?.column, "col_bmcrf_cuit_formula__c");
    });
  }
});

for (const app of [RSO_APP, FP_APP, LFP_APP] as InvoiceApp[]) {
  describe(`${app.code} definition matches frp_ddl.sql`, () => {
    const { invoice, ccpp } = app.tables;

    it("landing columns", () => {
      for (const f of app.listFields) expectColumn(invoice, f.column, f.type, `list.${f.key}`);
    });
    it("filters", () => {
      for (const f of app.filters) expectColumn(invoice, f.column, f.type, `filter.${f.key}`);
    });
    it("Details tab", () => {
      for (const f of app.detailFields) expectColumn(invoice, f.column, f.type, `details.${f.key}`);
    });
    it("CCPP tab", () => {
      for (const f of app.ccppFields) expectColumn(ccpp, f.column, f.type, `ccpp.${f.key}`);
    });
    it("global search vector", () => {
      const added = new RegExp(
        `ALTER TABLE gold\\.${invoice}\\s+ADD COLUMN ${SEARCH_VECTOR} tsvector;`,
      ).test(DDL);
      assert.ok(added, `frp_ddl.sql doesn't add ${invoice}.${SEARCH_VECTOR}`);
    });
    it("email columns", () => {
      for (const [key, column] of Object.entries(app.email)) {
        if (column)
          expectColumn(
            invoice,
            column,
            key === "receivedAt" ? "timestamp" : "text",
            `email.${key}`,
          );
      }
    });
  });
}

describe("saved language column matches db/init/04_user_preferences.sql", () => {
  const sql = readFileSync(
    new URL("../../db/init/04_user_preferences.sql", import.meta.url),
    "utf8",
  );

  it("adds the column the auth module reads and writes", () => {
    assert.match(
      sql,
      new RegExp(
        `ALTER TABLE gold\\.tbl_app_user\\s+ADD COLUMN IF NOT EXISTS ${PREFERRED_LANGUAGE_COLUMN} varchar\\(2\\)`,
      ),
    );
  });

  it("allows exactly the languages the API accepts", () => {
    const allowed = sql.match(/CHECK \(\w+ IN \(([^)]*)\)\)/)?.[1];
    assert.deepEqual(
      allowed?.split(",").map((v) => v.trim().replace(/'/g, "")),
      [...APP_LANGUAGES],
    );
  });
});
