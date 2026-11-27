import type { RowOf } from "../invoice-common/invoice-common.types.js";
import type { FP_CCPP_FIELDS, FP_DETAIL_FIELDS, FP_LIST_FIELDS } from "./fp.fields.js";

/**
 * Freight Processing (FP) response shapes, derived from the field lists in fp.fields.ts so they
 * can't drift. Timestamps are ISO strings in the JSON; DATE columns are `YYYY-MM-DD` strings.
 */

/** Landing row — gold.tbl_frp_invoice. */
export type FpInvoiceListRow = RowOf<typeof FP_LIST_FIELDS>;

/** Details tab — gold.tbl_frp_invoice. */
export type FpInvoiceDetails = RowOf<typeof FP_DETAIL_FIELDS>;

/** CCPP tab — gold.tbl_frp_ccpp. */
export type FpCcppRow = RowOf<typeof FP_CCPP_FIELDS>;
