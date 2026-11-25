import {
  countCcpp,
  queryCcppPage,
  queryInvoiceDetails,
  queryInvoiceExists,
} from "../invoice-common/invoice-common.model.js";
import { FP_CCPP_FIELDS, FP_DETAIL_FIELDS, FP_TABLES } from "./fp.fields.js";
import type { FpCcppRow, FpInvoiceDetails } from "./fp.types.js";

/** One FP invoice (Details tab), or undefined if missing or soft-deleted. */
export const queryFpInvoiceDetails = (id: string): Promise<FpInvoiceDetails | undefined> =>
  queryInvoiceDetails<FpInvoiceDetails>(FP_TABLES, FP_DETAIL_FIELDS, id);

export const queryFpInvoiceExists = (id: string): Promise<boolean> =>
  queryInvoiceExists(FP_TABLES, id);

/** One page of CCPP lines for an FP invoice. */
export const queryFpCcppPage = (
  invoiceId: string,
  pageSize: number,
  offset: number,
): Promise<FpCcppRow[]> =>
  queryCcppPage<FpCcppRow>(FP_TABLES, FP_CCPP_FIELDS, invoiceId, pageSize, offset);

export const countFpCcpp = (invoiceId: string): Promise<number> => countCcpp(FP_TABLES, invoiceId);
