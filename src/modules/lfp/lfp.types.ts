import type { RowOf } from "../invoice-common/invoice-common.types.js";
import type { LFP_CCPP_FIELDS, LFP_DETAIL_FIELDS, LFP_LIST_FIELDS } from "./lfp.fields.js";

/**
 * LATAM (LFP) response shapes, derived from the field lists in lfp.fields.ts so they
 * can't drift. Timestamps are ISO strings in the JSON; DATE columns are `YYYY-MM-DD` strings.
 */

/** Landing row — gold.tbl_lfp_invoice. */
export type LfpInvoiceListRow = RowOf<typeof LFP_LIST_FIELDS>;

/** Details tab — gold.tbl_lfp_invoice. */
export type LfpInvoiceDetails = RowOf<typeof LFP_DETAIL_FIELDS>;

/** CCPP tab — gold.tbl_lfp_ccpp. */
export type LfpCcppRow = RowOf<typeof LFP_CCPP_FIELDS>;
