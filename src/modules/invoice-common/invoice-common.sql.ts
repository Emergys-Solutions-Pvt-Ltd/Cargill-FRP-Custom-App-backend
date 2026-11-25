import type { FieldDef, Pagination } from "./invoice-common.types.js";

/**
 * SQL builders shared by the FRP app modules. Table, column and key names come from code
 * constants, never from requests; they are still checked here so a typo can't produce unsafe SQL.
 * Every request value is a bound parameter ($n).
 */

const IDENTIFIER = /^[a-z_][a-z0-9_]*$/;
const COLUMN = /^col_[a-z0-9_]+$/;
const KEY = /^[a-z][A-Za-z0-9]*$/;

const assertIdentifier = (value: string, what: string): void => {
  if (!IDENTIFIER.test(value)) throw new Error(`Invalid ${what}: ${value}`);
};

/** `schema.table`, with both parts checked. */
export const qualifiedTable = (schema: string, table: string): string => {
  assertIdentifier(schema, "schema name");
  assertIdentifier(table, "table name");
  return `${schema}.${table}`;
};

/** `col AS "key", …` for a field list. DATE columns come back as `YYYY-MM-DD` text. */
export const selectList = (fields: readonly FieldDef[]): string => {
  if (fields.length === 0) throw new Error("Field list is empty");
  return fields
    .map(({ key, column, kind }) => {
      if (!COLUMN.test(column)) throw new Error(`Invalid column name: ${column}`);
      if (!KEY.test(key)) throw new Error(`Invalid field key: ${key}`);
      const expr = kind === "date" ? `to_char(${column}, 'YYYY-MM-DD')` : column;
      return `${expr} AS "${key}"`;
    })
    .join(",\n      ");
};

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

/** Pagination block in the same shape as the ticket list. */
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
