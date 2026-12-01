import type { QueryResultRow } from "pg";
import getPool from "../../config/db.js";
import { ATTACHMENT_LOG_TABLE, ATTACHMENT_TABLE, goldTable } from "../../config/tables.js";
import {
  attachmentsSql,
  ccppCountSql,
  ccppPageSql,
  filterOptionsSql,
  invoiceCountSql,
  invoiceDetailsSql,
  invoiceEmailSql,
  invoiceExistsSql,
  invoicePageSql,
} from "./invoice-common.sql.js";
import type {
  AttachmentDbRow,
  InvoiceApp,
  InvoiceQuery,
  SortItem,
} from "./invoice-common.types.js";

/** COUNT(*) is BIGINT, which pg returns as a string. */
const toCount = (value: string | undefined): number => Number.parseInt(value ?? "0", 10);

export const queryInvoicePage = async <Row extends QueryResultRow>(
  app: InvoiceApp,
  query: InvoiceQuery,
  sort: readonly SortItem[],
  pageSize: number,
  offset: number,
): Promise<Row[]> => {
  const { sql, params } = invoicePageSql(
    goldTable(app.tables.invoice),
    app,
    query,
    sort,
    pageSize,
    offset,
  );
  const result = await getPool().query<Row>(sql, params);
  return result.rows;
};

export const countInvoices = async (app: InvoiceApp, query: InvoiceQuery): Promise<number> => {
  const { sql, params } = invoiceCountSql(goldTable(app.tables.invoice), app, query);
  const result = await getPool().query<{ total: string }>(sql, params);
  return toCount(result.rows[0]?.total);
};

/** Distinct values of one dropdown, at most MAX_FILTER_OPTIONS + 1 (to detect truncation). */
export const queryFilterOptions = async (
  app: InvoiceApp,
  query: InvoiceQuery,
  filterKey: string,
): Promise<string[]> => {
  const { sql, params } = filterOptionsSql(goldTable(app.tables.invoice), app, query, filterKey);
  const result = await getPool().query<{ value: string }>(sql, params);
  return result.rows.map((row) => row.value);
};

/** One invoice by record id, or undefined if it doesn't exist or is soft-deleted. */
export const queryInvoiceDetails = async <Row extends QueryResultRow>(
  app: InvoiceApp,
  id: string,
): Promise<Row | undefined> => {
  const result = await getPool().query<Row>(
    invoiceDetailsSql(goldTable(app.tables.invoice), app.detailFields),
    [id],
  );
  return result.rows[0];
};

export const queryInvoiceExists = async (app: InvoiceApp, id: string): Promise<boolean> => {
  const result = await getPool().query<{ exists: boolean }>(
    invoiceExistsSql(goldTable(app.tables.invoice)),
    [id],
  );
  return result.rows[0]?.exists ?? false;
};

export const queryCcppPage = async <Row extends QueryResultRow>(
  app: InvoiceApp,
  invoiceId: string,
  pageSize: number,
  offset: number,
): Promise<Row[]> => {
  const result = await getPool().query<Row>(
    ccppPageSql(goldTable(app.tables.ccpp), app.ccppFields),
    [invoiceId, pageSize, offset],
  );
  return result.rows;
};

export const countCcpp = async (app: InvoiceApp, invoiceId: string): Promise<number> => {
  const result = await getPool().query<{ total: string }>(
    ccppCountSql(goldTable(app.tables.ccpp)),
    [invoiceId],
  );
  return toCount(result.rows[0]?.total);
};

export interface InvoiceEmailRow {
  id: string;
  invoiceId: string | null;
  from: string | null;
  to: string | null;
  cc: string | null;
  subject: string | null;
  body: string | null;
  receivedAt: Date | null;
}

export const queryInvoiceEmail = async (
  app: InvoiceApp,
  id: string,
): Promise<InvoiceEmailRow | undefined> => {
  const result = await getPool().query<InvoiceEmailRow>(
    invoiceEmailSql(goldTable(app.tables.invoice), app),
    [id],
  );
  return result.rows[0];
};

/** Attachments whose parent is the given record id. */
export const queryAttachments = async (parentId: string): Promise<AttachmentDbRow[]> => {
  const result = await getPool().query<AttachmentDbRow>(
    attachmentsSql(goldTable(ATTACHMENT_TABLE), goldTable(ATTACHMENT_LOG_TABLE)),
    [parentId],
  );
  return result.rows;
};
