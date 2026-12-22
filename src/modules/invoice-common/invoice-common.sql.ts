import { prefixTsQuery } from "../../utils/sql.js";
import type {
  FieldDef,
  InvoiceApp,
  InvoiceQuery,
  Pagination,
  SortItem,
} from "./invoice-common.types.js";

/**
 * SQL builders shared by the FRP app modules. Table, column and key names come from app
 * definitions checked by `defineInvoiceApp` (and re-checked here); request keys are only ever
 * resolved through those definitions, and every request value is a bound parameter ($n).
 */

export { qualifiedTable } from "../../utils/sql.js";

export const COLUMN = /^col_[a-z0-9_]+$/;
export const KEY = /^[a-z][A-Za-z0-9]*$/;

/** Upper bound of values returned for one filter dropdown. */
export const MAX_FILTER_OPTIONS = 1000;

/**
 * Global-search column on every invoice table: a GIN-indexed tsvector the data team builds once
 * from the landing columns (the data is read-only), see the end of db/init/01_frp_ddl.sql.
 */
export const SEARCH_VECTOR = "search_vector";

export interface SqlWithParams {
  sql: string;
  params: unknown[];
}

const assertColumn = (column: string): void => {
  if (!COLUMN.test(column)) throw new Error(`Invalid column name: ${column}`);
};

/** True for NULL, empty and whitespace-only values. */
const isBlank = (column: string): string => `NULLIF(TRIM(${column}), '') IS NULL`;

/** How a column is selected so the JSON value has the documented type. */
export const selectExpression = ({ column, type }: Pick<FieldDef, "column" | "type">): string => {
  assertColumn(column);
  if (type === "date") return `to_char(${column}, 'YYYY-MM-DD')`;
  if (type === "numeric") return `${column}::float8`;
  return column;
};

/** `expr AS "key", …` for a field list. */
export const selectList = (fields: readonly FieldDef[]): string => {
  if (fields.length === 0) throw new Error("Field list is empty");
  return fields
    .map((field) => {
      if (!KEY.test(field.key)) throw new Error(`Invalid field key: ${field.key}`);
      return `${selectExpression(field)} AS "${field.key}"`;
    })
    .join(",\n      ");
};

// ─── Landing list ──────────────────────────────────────────────────────────────

/**
 * WHERE clause for the landing list, its count and the filter options: soft-deleted rows are
 * excluded, then global search and each active filter are ANDed. `excludeFilter` leaves one filter
 * out, so a dropdown lists every value still reachable under the *other* filters.
 *
 * Global search: every word must match the start of a word in the search vector (see
 * prefixTsQuery). Text with no letters or digits doesn't filter.
 */
export const invoiceWhere = (
  app: InvoiceApp,
  query: InvoiceQuery,
  excludeFilter?: string,
): SqlWithParams => {
  const conditions = ["col_isdeleted IS NOT TRUE"];
  const params: unknown[] = [];
  const bind = (value: unknown): string => {
    params.push(value);
    return `$${params.length}`;
  };

  const tsQuery = query.globalSearch ? prefixTsQuery(query.globalSearch) : undefined;
  if (tsQuery) conditions.push(`${SEARCH_VECTOR} @@ to_tsquery('simple', ${bind(tsQuery)})`);

  for (const filter of app.filters) {
    if (filter.key === excludeFilter) continue;
    assertColumn(filter.column);

    if (filter.mode === "multi") {
      const values = query.multi.get(filter.key);
      if (!values?.length) continue;
      const anyOf = `${filter.column} = ANY(${bind(values)}::text[])`;
      // The blank option (e.g. "None") also selects NULL and blank rows, which `= ANY` can't.
      conditions.push(
        filter.blankValue !== undefined && values.includes(filter.blankValue)
          ? `(${anyOf} OR ${isBlank(filter.column)})`
          : anyOf,
      );
      continue;
    }

    const range = query.ranges.get(filter.key);
    // Both bounds inclusive: a `to` date keeps every row from that whole day.
    if (range?.from) conditions.push(`${filter.column} >= ${bind(range.from)}::date`);
    if (range?.to) conditions.push(`${filter.column} < ${bind(range.to)}::date + 1`);
  }

  return { sql: `WHERE ${conditions.join("\n      AND ")}`, params };
};

/**
 * ORDER BY from the request's sort items, mapped through the app's sortable columns (never the
 * raw request text). Falls back to the app's default; `col_id` breaks ties so pages are stable.
 */
export const invoiceOrderBy = (app: InvoiceApp, sort: readonly SortItem[]): string => {
  const items = sort.length > 0 ? sort : [{ col: app.defaultSort.key, dir: app.defaultSort.dir }];
  const parts = items.map(({ col, dir }) => {
    const column = app.sortColumns.get(col);
    if (!column) throw new Error(`Unknown sort key for ${app.code}: ${col}`);
    return `${column} ${dir === "desc" ? "DESC" : "ASC"} NULLS LAST`;
  });
  return `ORDER BY ${[...parts, "col_id ASC"].join(", ")}`;
};

export const invoicePageSql = (
  invoiceTable: string,
  app: InvoiceApp,
  query: InvoiceQuery,
  sort: readonly SortItem[],
  pageSize: number,
  offset: number,
): SqlWithParams => {
  const where = invoiceWhere(app, query);
  const n = where.params.length;
  return {
    sql: `
    SELECT
      ${selectList(app.listFields)}
    FROM ${invoiceTable}
    ${where.sql}
    ${invoiceOrderBy(app, sort)}
    LIMIT $${n + 1} OFFSET $${n + 2}`,
    params: [...where.params, pageSize, offset],
  };
};

export const invoiceCountSql = (
  invoiceTable: string,
  app: InvoiceApp,
  query: InvoiceQuery,
): SqlWithParams => {
  const where = invoiceWhere(app, query);
  return {
    sql: `
    SELECT COUNT(*) AS "total"
    FROM ${invoiceTable}
    ${where.sql}`,
    params: where.params,
  };
};

/**
 * Distinct values of one multi-select filter under the other active filters. Fetches one more
 * than MAX_FILTER_OPTIONS so the caller can tell the list was cut. NULL and blank values are left
 * out because `= ANY(…)` could never select them, unless the filter has a `blankValue`: then they
 * are listed once as that value, which invoiceWhere maps back to them.
 */
export const filterOptionsSql = (
  invoiceTable: string,
  app: InvoiceApp,
  query: InvoiceQuery,
  filterKey: string,
): SqlWithParams => {
  const filter = app.filters.find((f) => f.key === filterKey && f.mode === "multi");
  if (!filter) throw new Error(`Unknown multi-select filter for ${app.code}: ${filterKey}`);
  assertColumn(filter.column);

  const where = invoiceWhere(app, query, filter.key);
  const order = `
    ORDER BY 1
    LIMIT ${MAX_FILTER_OPTIONS + 1}`;

  if (filter.blankValue === undefined) {
    return {
      sql: `
    SELECT DISTINCT ${filter.column} AS "value"
    FROM ${invoiceTable}
    ${where.sql}
      AND NULLIF(TRIM(${filter.column}), '') IS NOT NULL${order}`,
      params: where.params,
    };
  }

  const blank = `$${where.params.length + 1}::text`;
  return {
    sql: `
    SELECT DISTINCT CASE WHEN ${isBlank(filter.column)} THEN ${blank} ELSE ${filter.column} END AS "value"
    FROM ${invoiceTable}
    ${where.sql}${order}`,
    params: [...where.params, filter.blankValue],
  };
};

// ─── Detail page ───────────────────────────────────────────────────────────────

/** One invoice by record id ($1). Soft-deleted rows are treated as missing. */
export const invoiceDetailsSql = (invoiceTable: string, fields: readonly FieldDef[]): string => `
    SELECT
      ${selectList(fields)}
    FROM ${invoiceTable}
    WHERE col_id = $1
      AND col_isdeleted IS NOT TRUE
    LIMIT 1`;

/** Whether an invoice ($1) exists and isn't soft-deleted. */
export const invoiceExistsSql = (invoiceTable: string): string => `
    SELECT EXISTS (
      SELECT 1 FROM ${invoiceTable}
      WHERE col_id = $1
        AND col_isdeleted IS NOT TRUE
    ) AS "exists"`;

/** One page of CCPP lines for an invoice ($1), with LIMIT $2 OFFSET $3. */
export const ccppPageSql = (ccppTable: string, fields: readonly FieldDef[]): string => `
    SELECT
      ${selectList(fields)}
    FROM ${ccppTable}
    WHERE col_bmcrf_link_invoice__c = $1
      AND col_isdeleted IS NOT TRUE
    ORDER BY col_name, col_id
    LIMIT $2 OFFSET $3`;

/** Number of CCPP lines for an invoice ($1). */
export const ccppCountSql = (ccppTable: string): string => `
    SELECT COUNT(*) AS "total"
    FROM ${ccppTable}
    WHERE col_bmcrf_link_invoice__c = $1
      AND col_isdeleted IS NOT TRUE`;

/** The email that brought the invoice in ($1). */
export const invoiceEmailSql = (invoiceTable: string, app: InvoiceApp): string => {
  const { from, subject, body, receivedAt, to, cc } = app.email;
  const text = (column: string | undefined): string => {
    if (column === undefined) return "NULL::text";
    assertColumn(column);
    return column;
  };
  for (const column of [from, subject, body, receivedAt]) assertColumn(column);
  return `
    SELECT
      col_id      AS "id",
      col_name    AS "invoiceId",
      ${from}     AS "from",
      ${text(to)} AS "to",
      ${text(cc)} AS "cc",
      ${subject}  AS "subject",
      ${body}     AS "body",
      ${receivedAt} AS "receivedAt"
    FROM ${invoiceTable}
    WHERE col_id = $1
      AND col_isdeleted IS NOT TRUE
    LIMIT 1`;
};

/**
 * Attachments of one record ($1), newest first. Download count comes from the history rows, so it
 * matches /attachments/get-download-history. Storage paths stay server-side.
 */
export const attachmentsSql = (attachmentTable: string, logTable: string): string => `
    SELECT
      a.col_id                  AS "attachmentId",
      a.col_name                AS "fileName",
      a.col_contenttype         AS "contentType",
      a.col_bodylength::float8  AS "sizeBytes",
      a.col_description         AS "description",
      a.col_createddate         AS "createdDate",
      a.col_lastmodifieddate    AS "lastModifiedDate",
      a.col_created_by_user     AS "uploadedBy",
      (SELECT COUNT(*)::int FROM ${logTable} l WHERE l.col_attachment_id = a.col_id) AS "downloadCount"
    FROM ${attachmentTable} a
    WHERE a.col_parentid = $1
      AND a.col_isdeleted IS NOT TRUE
    ORDER BY a.col_lastmodifieddate DESC NULLS LAST, a.col_id`;

/** Pagination block shared by every list. */
export const buildPagination = (total: number, page: number, pageSize: number): Pagination => {
  const totalPages = Math.ceil(total / pageSize);
  return {
    total,
    page,
    pageSize,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};
