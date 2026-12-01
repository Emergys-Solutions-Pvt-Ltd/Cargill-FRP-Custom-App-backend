import { getAttachmentFileType } from "../../utils/s3Utils.js";
import { toInvoiceQuery } from "./invoice-common.app.js";
import {
  countCcpp,
  countInvoices,
  queryAttachments,
  queryCcppPage,
  queryFilterOptions,
  queryInvoiceDetails,
  queryInvoiceEmail,
  queryInvoiceExists,
  queryInvoicePage,
} from "./invoice-common.model.js";
import { buildPagination, MAX_FILTER_OPTIONS } from "./invoice-common.sql.js";
import type {
  AttachmentRow,
  CcppPage,
  CcppPageBody,
  FilterOptions,
  FilterOptionsBody,
  InvoiceApp,
  InvoiceEmail,
  InvoiceListBody,
  InvoicePage,
} from "./invoice-common.types.js";

/** Rows of the generic services are plain JSON objects; each app types them with RowOf<…>. */
type Row = Record<string, unknown>;

/** "a@x.com; b@y.com, c@z.com" → ["a@x.com", "b@y.com", "c@z.com"]; null stays null. */
export const splitAddresses = (value: string | null): string[] | null =>
  value === null
    ? null
    : value
        .split(/[;,]/)
        .map((address) => address.trim())
        .filter(Boolean);

/** Landing list: one page plus the total, with search, filters and sort applied. */
export const fetchInvoicePage = async (
  app: InvoiceApp,
  body: InvoiceListBody,
): Promise<InvoicePage<Row>> => {
  const { page, pageSize, sort } = body;
  const query = toInvoiceQuery(app, body);

  const [invoices, total] = await Promise.all([
    queryInvoicePage<Row>(app, query, sort, pageSize, (page - 1) * pageSize),
    countInvoices(app, query),
  ]);

  return { invoices, pagination: buildPagination(total, page, pageSize) };
};

/** Values for one filter dropdown, given the search and the other filters currently applied. */
export const fetchFilterOptions = async (
  app: InvoiceApp,
  body: FilterOptionsBody,
): Promise<FilterOptions> => {
  const values = await queryFilterOptions(app, toInvoiceQuery(app, body), body.filterKey);
  return {
    filterKey: body.filterKey,
    options: values.slice(0, MAX_FILTER_OPTIONS),
    truncated: values.length > MAX_FILTER_OPTIONS,
  };
};

/** Details tab. Null if the invoice doesn't exist or is soft-deleted. */
export const fetchInvoiceDetails = async (app: InvoiceApp, id: string): Promise<Row | null> =>
  (await queryInvoiceDetails<Row>(app, id)) ?? null;

/**
 * CCPP tab, one page at a time.
 * Null if the invoice doesn't exist, so the caller can answer 404 instead of an empty page.
 */
export const fetchCcppPage = async (
  app: InvoiceApp,
  { id, page, pageSize }: CcppPageBody,
): Promise<CcppPage<Row> | null> => {
  const [exists, total, rows] = await Promise.all([
    queryInvoiceExists(app, id),
    countCcpp(app, id),
    queryCcppPage<Row>(app, id, pageSize, (page - 1) * pageSize),
  ]);
  if (!exists) return null;
  return { ccpp: rows, pagination: buildPagination(total, page, pageSize) };
};

/** The email the invoice arrived with. Null if the invoice doesn't exist. */
export const fetchInvoiceEmail = async (
  app: InvoiceApp,
  id: string,
): Promise<InvoiceEmail | null> => {
  const row = await queryInvoiceEmail(app, id);
  if (!row) return null;
  return { ...row, to: splitAddresses(row.to), cc: splitAddresses(row.cc) };
};

/** Attachments of one invoice. Null if the invoice doesn't exist. */
export const fetchInvoiceAttachments = async (
  app: InvoiceApp,
  id: string,
): Promise<{ attachments: AttachmentRow[] } | null> => {
  const [exists, rows] = await Promise.all([queryInvoiceExists(app, id), queryAttachments(id)]);
  if (!exists) return null;
  const attachments = rows.map((row) => ({
    ...row,
    fileType: getAttachmentFileType(row.fileName, row.contentType),
  }));
  return { attachments };
};
