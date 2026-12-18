import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { FP_APP } from "../../src/modules/fp/fp.fields.js";
import { LFP_APP } from "../../src/modules/lfp/lfp.fields.js";
import { RSO_APP } from "../../src/modules/rso/rso.fields.js";
import {
  defineInvoiceApp,
  toInvoiceQuery,
} from "../../src/modules/invoice-common/invoice-common.app.js";
import {
  filterOptionsSql,
  invoiceCountSql,
  invoiceOrderBy,
  invoicePageSql,
  invoiceWhere,
  MAX_FILTER_OPTIONS,
  selectList,
} from "../../src/modules/invoice-common/invoice-common.sql.js";
import type { InvoiceAppConfig } from "../../src/modules/invoice-common/invoice-common.types.js";
import { prefixTsQuery } from "../../src/utils/sql.js";

const query = (body: Record<string, unknown>) => toInvoiceQuery(FP_APP, body);

/** A small valid definition to mutate in the rejection tests. */
const baseConfig: InvoiceAppConfig = {
  code: "tst",
  schemaPrefix: "Tst",
  tag: "Test",
  tables: { invoice: "tbl_tst_invoice", ccpp: "tbl_tst_ccpp" },
  listFields: [
    { key: "id", column: "col_id", type: "text" },
    { key: "invoiceId", column: "col_name", type: "text" },
    { key: "receivedAt", column: "col_received", type: "timestamp" },
  ],
  defaultSort: { key: "receivedAt", dir: "desc" },
  filters: [
    { key: "status", column: "col_status", type: "text", mode: "multi" },
    { key: "receivedAt", column: "col_received", type: "timestamp", mode: "dateRange" },
  ],
  detailFields: [{ key: "id", column: "col_id", type: "text" }],
  ccppFields: [{ key: "id", column: "col_id", type: "text" }],
  email: { from: "col_from", subject: "col_subject", body: "col_body", receivedAt: "col_received" },
  ccppPageSize: 8,
};

describe("defineInvoiceApp", () => {
  it("accepts a valid definition and builds its lookups", () => {
    const app = defineInvoiceApp(baseConfig);
    assert.deepEqual([...app.sortColumns.keys()], ["invoiceId", "receivedAt"]);
    assert.deepEqual(app.multiFilterKeys, ["status"]);
  });

  const rejects: [string, Partial<InvoiceAppConfig>, RegExp][] = [
    [
      "an unsafe column",
      { detailFields: [{ key: "id", column: "col_id; DROP TABLE x", type: "text" }] },
      /invalid column/,
    ],
    [
      "an unsafe table",
      { tables: { invoice: "tbl_x; --", ccpp: "tbl_y" } },
      /Invalid invoice table/,
    ],
    [
      "a duplicate key",
      {
        ccppFields: [
          { key: "id", column: "col_id", type: "text" },
          { key: "id", column: "col_other", type: "text" },
        ],
      },
      /duplicate key/,
    ],
    [
      "a list without id",
      { detailFields: [{ key: "name", column: "col_name", type: "text" }] },
      /must include/,
    ],
    [
      "a multi-select on a non-text column",
      { filters: [{ key: "amount", column: "col_amount", type: "number", mode: "multi" }] },
      /must be on a text column/,
    ],
    [
      "a date range on a text column",
      { filters: [{ key: "when", column: "col_when", type: "text", mode: "dateRange" }] },
      /date\/timestamp column/,
    ],
    [
      "a filter key that collides with a request key",
      { filters: [{ key: "page", column: "col_page", type: "text", mode: "multi" }] },
      /reserved or duplicated/,
    ],
    [
      "generated range keys that collide with another filter",
      {
        filters: [
          { key: "createdFrom", column: "col_a", type: "text", mode: "multi" },
          { key: "created", column: "col_b", type: "date", mode: "dateRange" },
        ],
      },
      /reserved or duplicated/,
    ],
    [
      "a default sort on an unknown key",
      { defaultSort: { key: "nope", dir: "asc" } },
      /defaultSort/,
    ],
    [
      "an allValue on a date range",
      {
        filters: [
          { key: "when", column: "col_when", type: "date", mode: "dateRange", allValue: "All" },
        ],
      },
      /multi-select filters only/,
    ],
    [
      "a blank blankValue",
      {
        filters: [
          { key: "status", column: "col_status", type: "text", mode: "multi", blankValue: " " },
        ],
      },
      /1–255 characters/,
    ],
    [
      "the same allValue and blankValue",
      {
        filters: [
          {
            key: "status",
            column: "col_status",
            type: "text",
            mode: "multi",
            allValue: "None",
            blankValue: "None",
          },
        ],
      },
      /must differ/,
    ],
  ];
  for (const [what, override, message] of rejects) {
    it(`rejects ${what}`, () => {
      assert.throws(() => defineInvoiceApp({ ...baseConfig, ...override }), message);
    });
  }
});

describe("Status filter", () => {
  for (const app of [RSO_APP, FP_APP, LFP_APP]) {
    it(`${app.code} offers "All" and "None" on col_bmcrf_status__c`, () => {
      const status = app.filters.find((f) => f.key === "status");
      assert.equal(status?.column, "col_bmcrf_status__c");
      assert.equal(status?.mode, "multi");
      assert.equal(status?.allValue, "All");
      assert.equal(status?.blankValue, "None");
    });
  }
});

describe("selectList", () => {
  it("formats DATE as text and casts NUMERIC to float8", () => {
    const sql = selectList([
      { key: "id", column: "col_id", type: "text" },
      { key: "day", column: "col_day", type: "date" },
      { key: "amount", column: "col_amount", type: "numeric" },
    ]);
    assert.match(sql, /col_id AS "id"/);
    assert.match(sql, /to_char\(col_day, 'YYYY-MM-DD'\) AS "day"/);
    assert.match(sql, /col_amount::float8 AS "amount"/);
  });
});

describe("prefixTsQuery", () => {
  it("requires every word as a prefix", () => {
    assert.equal(prefixTsQuery("  Gui PAL "), "gui:* & pal:*");
  });
  it("splits on anything that isn't a letter or digit, like the vector's email part", () => {
    assert.equal(prefixTsQuery("guido_paladino@cargill"), "guido:* & paladino:* & cargill:*");
    assert.equal(prefixTsQuery("José Núñez"), "josé:* & núñez:*");
  });
  it("matches a run of digits with or without the sign the parser keeps", () => {
    assert.equal(prefixTsQuery("+9189"), "(9189:* | +9189:* | -9189:*)");
    assert.equal(prefixTsQuery("cargill 91"), "cargill:* & (91:* | +91:* | -91:*)");
  });
  it("matches an invoice id and a date as the vector stores them", () => {
    // to_tsvector('simple', 'IN-0000407181 2026-07-02') = 'in' '-0000407181' '2026' '-07' '-02'
    assert.equal(
      prefixTsQuery("IN-0000407181"),
      "in:* & (0000407181:* | +0000407181:* | -0000407181:*)",
    );
    assert.equal(prefixTsQuery("2026-07"), "(2026:* | +2026:* | -2026:*) & (07:* | +07:* | -07:*)");
  });
  it("never passes tsquery operators through", () => {
    assert.equal(prefixTsQuery("a & !b | (c) <-> d:* 'e'"), "a:* & b:* & c:* & d:* & e:*");
  });
  it("is undefined when no word is left, and caps the word count", () => {
    assert.equal(prefixTsQuery(" @!%- "), undefined);
    assert.equal(
      prefixTsQuery("a b c d e f g h i j"),
      "a:* & b:* & c:* & d:* & e:* & f:* & g:* & h:*",
    );
  });
});

describe("invoiceWhere", () => {
  it("always excludes soft-deleted rows", () => {
    const { sql, params } = invoiceWhere(FP_APP, query({}));
    assert.equal(sql, "WHERE col_isdeleted IS NOT TRUE");
    assert.deepEqual(params, []);
  });

  it("binds search, multi-select and date bounds as parameters", () => {
    const { sql, params } = invoiceWhere(
      FP_APP,
      query({
        globalSearch: "  o'brien%  ",
        status: ["Settled", "Received"],
        invoiceDateFrom: "2026-07-01",
        invoiceDateTo: "2026-07-31",
      }),
    );
    assert.match(sql, /search_vector @@ to_tsquery\('simple', \$1\)/);
    assert.match(sql, /col_bmcrf_status__c = ANY\(\$2::text\[\]\)/);
    assert.match(sql, /col_bmcrf_invoice_date__c >= \$3::date/);
    // `to` is inclusive: everything before the next day.
    assert.match(sql, /col_bmcrf_invoice_date__c < \$4::date \+ 1/);
    assert.deepEqual(params, [
      "o:* & brien:*",
      ["Settled", "Received"],
      "2026-07-01",
      "2026-07-31",
    ]);
    assert.doesNotMatch(sql, /brien|Settled|2026/);
  });

  it("doesn't search on text with no letters or digits", () => {
    const { sql, params } = invoiceWhere(FP_APP, query({ globalSearch: " %_-@ " }));
    assert.equal(sql, "WHERE col_isdeleted IS NOT TRUE");
    assert.deepEqual(params, []);
  });

  it("ignores empty multi-selects and unknown body keys", () => {
    const { sql, params } = invoiceWhere(
      FP_APP,
      query({ status: [], __proto__: ["x"], constructor: ["y"], notAFilter: ["z"] }),
    );
    assert.equal(sql, "WHERE col_isdeleted IS NOT TRUE");
    assert.deepEqual(params, []);
  });

  it('treats "All" as no status filter, in any case and alongside other values', () => {
    for (const status of [["All"], ["all"], ["Rejected", " ALL "]]) {
      const { sql, params } = invoiceWhere(FP_APP, query({ status }));
      assert.equal(sql, "WHERE col_isdeleted IS NOT TRUE", JSON.stringify(status));
      assert.deepEqual(params, []);
    }
  });

  it('applies "All" only to filters that declare it', () => {
    const { sql, params } = invoiceWhere(FP_APP, query({ stage: ["All"] }));
    assert.match(sql, /col_bmcrf_stage__c = ANY\(\$1::text\[\]\)/);
    assert.deepEqual(params, [["All"]]);
  });

  it('lets "None" also match invoices with no status', () => {
    const { sql, params } = invoiceWhere(FP_APP, query({ status: ["None", "Rejected"] }));
    assert.match(
      sql,
      /\(col_bmcrf_status__c = ANY\(\$1::text\[\]\) OR NULLIF\(TRIM\(col_bmcrf_status__c\), ''\) IS NULL\)/,
    );
    assert.deepEqual(params, [["None", "Rejected"]]);

    const withoutNone = invoiceWhere(FP_APP, query({ status: ["Rejected"] }));
    assert.doesNotMatch(withoutNone.sql, /IS NULL/);
  });

  it("leaves out the filter whose options are being listed", () => {
    const { sql } = invoiceWhere(
      FP_APP,
      query({ status: ["Settled"], stage: ["Approved"] }),
      "status",
    );
    assert.doesNotMatch(sql, /col_bmcrf_status__c/);
    assert.match(sql, /col_bmcrf_stage__c = ANY/);
  });
});

describe("invoiceOrderBy", () => {
  it("uses the default sort with a stable tie-breaker", () => {
    assert.equal(
      invoiceOrderBy(FP_APP, []),
      "ORDER BY col_bmcrf_reception_date_time__c DESC NULLS LAST, col_id ASC",
    );
  });

  it("maps request keys to columns", () => {
    assert.equal(
      invoiceOrderBy(FP_APP, [
        { col: "vendorName", dir: "asc" },
        { col: "invoiceId", dir: "desc" },
      ]),
      "ORDER BY col_bmcrf_vendor_name__c ASC NULLS LAST, col_name DESC NULLS LAST, col_id ASC",
    );
  });

  for (const key of ["__proto__", "constructor", "id", "col_name", "vendorName; DROP TABLE x"]) {
    it(`throws on sort key ${JSON.stringify(key)}`, () => {
      assert.throws(() => invoiceOrderBy(FP_APP, [{ col: key, dir: "asc" }]), /Unknown sort key/);
    });
  }
});

describe("list, count and options SQL", () => {
  it("puts LIMIT/OFFSET after the filter parameters and counts with the same WHERE", () => {
    const q = query({ status: ["Settled"], globalSearch: "x" });
    const page = invoicePageSql("gold.tbl_frp_invoice", FP_APP, q, [], 10, 20);
    assert.match(page.sql, /LIMIT \$3 OFFSET \$4/);
    assert.deepEqual(page.params.slice(-2), [10, 20]);

    const count = invoiceCountSql("gold.tbl_frp_invoice", FP_APP, q);
    assert.deepEqual(count.params, page.params.slice(0, -2));
    assert.ok(page.sql.includes(count.sql.split("FROM gold.tbl_frp_invoice")[1]!.trim()));
  });

  it("lists distinct non-blank values, one more than the cap", () => {
    const { sql, params } = filterOptionsSql("gold.tbl_frp_invoice", FP_APP, query({}), "stage");
    assert.match(sql, /SELECT DISTINCT col_bmcrf_stage__c AS "value"/);
    assert.match(sql, /NULLIF\(TRIM\(col_bmcrf_stage__c\), ''\) IS NOT NULL/);
    assert.match(sql, new RegExp(`LIMIT ${MAX_FILTER_OPTIONS + 1}`));
    assert.deepEqual(params, []);
  });

  it('lists invoices with no status once, as "None", after the other filters\' parameters', () => {
    const { sql, params } = filterOptionsSql(
      "gold.tbl_frp_invoice",
      FP_APP,
      query({ stage: ["Approved"], status: ["Rejected"] }),
      "status",
    );
    assert.match(
      sql,
      /SELECT DISTINCT CASE WHEN NULLIF\(TRIM\(col_bmcrf_status__c\), ''\) IS NULL THEN \$2::text ELSE col_bmcrf_status__c END AS "value"/,
    );
    assert.doesNotMatch(sql, /IS NOT NULL/);
    assert.match(sql, new RegExp(`LIMIT ${MAX_FILTER_OPTIONS + 1}`));
    assert.deepEqual(params, [["Approved"], "None"]);
  });

  it("refuses options for a date range or unknown key", () => {
    assert.throws(() => filterOptionsSql("t", FP_APP, query({}), "invoiceDate"), /Unknown/);
    assert.throws(() => filterOptionsSql("t", FP_APP, query({}), "__proto__"), /Unknown/);
  });
});
