import { assertIdentifier } from "../../utils/sql.js";
import { COLUMN, KEY } from "./invoice-common.sql.js";
import type {
  FieldDef,
  FieldType,
  InvoiceApp,
  InvoiceAppConfig,
  InvoiceQuery,
} from "./invoice-common.types.js";

/** Body keys the list/filter-options requests use for themselves. */
const RESERVED_REQUEST_KEYS = new Set(["page", "pageSize", "sort", "globalSearch", "filterKey"]);

const SEARCHABLE_TYPES = new Set<FieldType>(["text", "integer", "bigint"]);
const DATE_TYPES = new Set<FieldType>(["date", "timestamp"]);

const fail = (code: string, message: string): never => {
  throw new Error(`Invoice app "${code}": ${message}`);
};

const checkFields = (code: string, list: string, fields: readonly FieldDef[]): void => {
  if (fields.length === 0) fail(code, `${list} is empty`);
  const keys = new Set<string>();
  for (const { key, column } of fields) {
    if (!KEY.test(key)) fail(code, `${list}: invalid key "${key}"`);
    if (!COLUMN.test(column)) fail(code, `${list}: invalid column "${column}"`);
    if (keys.has(key)) fail(code, `${list}: duplicate key "${key}"`);
    keys.add(key);
  }
  if (!fields.some((f) => f.key === "id" && f.column === "col_id")) {
    fail(code, `${list} must include { key: "id", column: "col_id" }`);
  }
};

/** Request keys a filter adds to the list/filter-options body. */
export const filterRequestKeys = (filter: InvoiceAppConfig["filters"][number]): string[] =>
  filter.mode === "multi" ? [filter.key] : [`${filter.key}From`, `${filter.key}To`];

/**
 * Checks an app definition once, at module load, and builds its lookups. A mistake here
 * (bad column name, duplicate key, filter on the wrong column type, …) stops the server from
 * starting instead of surfacing as a 500 on some request.
 */
export const defineInvoiceApp = (config: InvoiceAppConfig): InvoiceApp => {
  const { code } = config;
  assertIdentifier(code, "app code");
  assertIdentifier(config.tables.invoice, "invoice table");
  assertIdentifier(config.tables.ccpp, "CCPP table");
  if (!/^[A-Z][A-Za-z0-9]*$/.test(config.schemaPrefix)) fail(code, "invalid schemaPrefix");

  checkFields(code, "listFields", config.listFields);
  checkFields(code, "detailFields", config.detailFields);
  checkFields(code, "ccppFields", config.ccppFields);

  for (const column of Object.values(config.email)) {
    if (column !== undefined && !COLUMN.test(column))
      fail(code, `email: invalid column "${column}"`);
  }

  const sortColumns = new Map<string, string>();
  const searchColumns: string[] = [];
  for (const field of config.listFields) {
    if (field.sortable !== false && field.key !== "id") sortColumns.set(field.key, field.column);
    if (field.searchable) {
      if (!SEARCHABLE_TYPES.has(field.type)) {
        fail(code, `listFields: "${field.key}" (${field.type}) can't be searchable`);
      }
      searchColumns.push(field.column);
    }
  }
  if (searchColumns.length === 0) fail(code, "no searchable landing column");
  if (!sortColumns.has(config.defaultSort.key)) {
    fail(code, `defaultSort "${config.defaultSort.key}" isn't a sortable landing column`);
  }

  const requestKeys = new Set<string>();
  for (const filter of config.filters) {
    if (!KEY.test(filter.key)) fail(code, `filters: invalid key "${filter.key}"`);
    if (!COLUMN.test(filter.column)) fail(code, `filters: invalid column "${filter.column}"`);
    if (filter.mode === "multi" && filter.type !== "text") {
      fail(code, `filters: multi-select "${filter.key}" must be on a text column`);
    }
    if (filter.mode === "dateRange" && !DATE_TYPES.has(filter.type)) {
      fail(code, `filters: date range "${filter.key}" must be on a date/timestamp column`);
    }
    for (const key of filterRequestKeys(filter)) {
      if (RESERVED_REQUEST_KEYS.has(key) || requestKeys.has(key)) {
        fail(code, `filters: request key "${key}" is reserved or duplicated`);
      }
      requestKeys.add(key);
    }
  }
  if (config.ccppPageSize < 1 || config.ccppPageSize > 100) fail(code, "ccppPageSize out of range");

  return Object.freeze({
    ...config,
    sortColumns,
    multiFilterKeys: config.filters.filter((f) => f.mode === "multi").map((f) => f.key),
    searchExpression: `concat_ws(' ', ${searchColumns.join(", ")})`,
  });
};

/**
 * Reads search and filter values out of a validated list/filter-options body. Only keys from the
 * app definition are read, so a request can't introduce anything else.
 */
export const toInvoiceQuery = (app: InvoiceApp, body: Record<string, unknown>): InvoiceQuery => {
  const multi = new Map<string, readonly string[]>();
  const ranges = new Map<string, { from?: string; to?: string }>();

  for (const filter of app.filters) {
    if (filter.mode === "multi") {
      const values = body[filter.key];
      if (Array.isArray(values) && values.length > 0) multi.set(filter.key, values.map(String));
      continue;
    }
    const from = body[`${filter.key}From`];
    const to = body[`${filter.key}To`];
    if (typeof from === "string" || typeof to === "string") {
      ranges.set(filter.key, {
        ...(typeof from === "string" ? { from } : {}),
        ...(typeof to === "string" ? { to } : {}),
      });
    }
  }

  const globalSearch = typeof body.globalSearch === "string" ? body.globalSearch : undefined;
  return { globalSearch, multi, ranges };
};
