import { buildPagination } from "../invoice-common/invoice-common.sql.js";
import type { CcppPage, CcppPageBody } from "../invoice-common/invoice-common.types.js";
import {
  countFpCcpp,
  queryFpCcppPage,
  queryFpInvoiceDetails,
  queryFpInvoiceExists,
} from "./fp.model.js";
import type { FpCcppRow, FpInvoiceDetails } from "./fp.types.js";

/** Details tab for one FP invoice. Returns null if it doesn't exist or is soft-deleted. */
export const fetchFpInvoiceDetails = async (id: string): Promise<FpInvoiceDetails | null> =>
  (await queryFpInvoiceDetails(id)) ?? null;

/**
 * CCPP tab for one FP invoice, one page at a time.
 * Returns null if the invoice doesn't exist, so the caller can answer 404 instead of an empty page.
 */
export const fetchFpCcpp = async ({
  id,
  page,
  pageSize,
}: CcppPageBody): Promise<CcppPage<FpCcppRow> | null> => {
  const offset = (page - 1) * pageSize;

  const [exists, total, rows] = await Promise.all([
    queryFpInvoiceExists(id),
    countFpCcpp(id),
    queryFpCcppPage(id, pageSize, offset),
  ]);

  if (!exists) return null;

  return { ccpp: rows, pagination: buildPagination(total, page, pageSize) };
};
