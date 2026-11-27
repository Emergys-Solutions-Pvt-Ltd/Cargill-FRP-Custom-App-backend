import type { RowOf } from "../invoice-common/invoice-common.types.js";
import type { RSO_CCPP_FIELDS, RSO_DETAIL_FIELDS, RSO_LIST_FIELDS } from "./rso.fields.js";

/**
 * Rosario GO (RSO) response shapes, derived from the field lists in rso.fields.ts so they
 * can't drift. Timestamps are ISO strings in the JSON; DATE columns are `YYYY-MM-DD` strings.
 */

/** Landing row — gold.tbl_ros_invoice. */
export type RsoInvoiceListRow = RowOf<typeof RSO_LIST_FIELDS>;

/** Details tab — gold.tbl_ros_invoice. */
export type RsoInvoiceDetails = RowOf<typeof RSO_DETAIL_FIELDS>;

/** CCPP tab — gold.tbl_ros_ccpp. */
export type RsoCcppRow = RowOf<typeof RSO_CCPP_FIELDS>;
