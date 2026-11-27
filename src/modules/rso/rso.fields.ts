import { defineInvoiceApp } from "../invoice-common/invoice-common.app.js";
import type { FieldDef, FilterDef, ListFieldDef } from "../invoice-common/invoice-common.types.js";

/**
 * Rosario GO Freight Processing field mapping.
 *
 * TODO(mapping): PROVISIONAL. The mapping sheet covers Freight Processing only. Every field here is
 * a label read from the Figma "Rosario GO" screens, matched to a tbl_ros_* column in frp_ddl.sql by
 * name and by the Freight Processing mapping. Fields that no column matches by name carry a `note`.
 * Rohan / Santosh to confirm; see docs/mapping-gaps.md.
 * Changing a column is a one-line edit here: SQL, validation, Swagger and types all follow.
 */

/** Figma landing table: INVOICE ID | EMAIL RECEPTION DATE | STATUS | 1° | 2° | COUNTRY STATION | VENDOR NAME | CUIT. */
export const RSO_LIST_FIELDS = [
  { key: "id", column: "col_id", type: "text", sortable: false },
  { key: "invoiceId", column: "col_name", type: "text", searchable: true },
  { key: "emailReceptionDate", column: "col_bmcrf_email_reception_date__c", type: "timestamp" },
  { key: "status", column: "col_bmcrf_status__c", type: "text", searchable: true },
  {
    key: "firstInvoiceNumber",
    column: "col_bmcrf_1_invoice_number__c",
    type: "text",
    searchable: true,
  },
  {
    key: "secondInvoiceNumber",
    column: "col_bmcrf_2_invoice_number__c",
    type: "text",
    searchable: true,
  },
  {
    key: "countryStation",
    column: "col_bmcrf_country_stations__c",
    type: "text",
    searchable: true,
  },
  { key: "vendorName", column: "col_bmcrf_vendor_name__c", type: "text", searchable: true },
  { key: "cuit", column: "col_bmcrf_cuit__c", type: "text", searchable: true },
] as const satisfies readonly ListFieldDef[];

/** Filter panel. Figma designs only Status; the others are optional for the frontend. */
export const RSO_FILTERS = [
  { key: "status", column: "col_bmcrf_status__c", type: "text", mode: "multi" },
  { key: "stage", column: "col_bmcrf_stage__c", type: "text", mode: "multi" },
  { key: "countryStation", column: "col_bmcrf_country_stations__c", type: "text", mode: "multi" },
  {
    key: "emailReceptionDate",
    column: "col_bmcrf_email_reception_date__c",
    type: "timestamp",
    mode: "dateRange",
  },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", type: "date", mode: "dateRange" },
] as const satisfies readonly FilterDef[];

const PROVISIONAL = "Provisional mapping from the Figma label";

/** Figma Details tab, in screen order (left to right, top to bottom). */
export const RSO_DETAIL_FIELDS = [
  { key: "id", column: "col_id", type: "text" },
  { key: "invoiceId", column: "col_name", type: "text" },
  { key: "firstInvoiceNumber", column: "col_bmcrf_1_invoice_number__c", type: "text" },
  { key: "secondInvoiceNumber", column: "col_bmcrf_2_invoice_number__c", type: "text" },
  // Same choice as FP's sheet (Details uses the CUIT formula). tbl_ros_invoice also has col_bmcrf_cuit__c.
  { key: "cuit", column: "col_bmcrf_cuit_formula__c", type: "text", note: PROVISIONAL },
  { key: "vendorLegalName", column: "col_bmcrf_vendor_name__c", type: "text" },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", type: "date" },
  { key: "invoiceExpiryDate", column: "col_bmcrf_invoice_expiry_date__c", type: "timestamp" },
  { key: "creditNote", column: "col_bmcrf_credit_note__c", type: "boolean" },
  { key: "invoiceNoOfLines", column: "col_bmcrf_invoice_number_of_lines__c", type: "number" },
  { key: "invoiceSubtotal", column: "col_bmcrf_invoice_subtotal__c", type: "number" },
  {
    key: "invoiceSubtotalWithTax",
    column: "col_bmcrf_invoice_subtotal_with_tax__c",
    type: "number",
  },
  { key: "countryStation", column: "col_bmcrf_country_stations__c", type: "text" },
  { key: "stage", column: "col_bmcrf_stage__c", type: "text" },
  { key: "status", column: "col_bmcrf_status__c", type: "text" },
  { key: "highPriority", column: "col_bmcrf_high_priority__c", type: "boolean" },
  { key: "totalPrice", column: "col_bmcrf_ccpp_total__c", type: "number", note: PROVISIONAL },
  { key: "receptionObservation", column: "col_bmcrf_observation__c", type: "text" },
  { key: "analysedDate", column: "col_bmcrf_analysed_date__c", type: "timestamp" },
  { key: "settlementNumber", column: "col_bmcrf_settlement_number__c", type: "number" },
  { key: "settlementDate", column: "col_bmcrf_settlement_date__c", type: "timestamp" },
  { key: "vipDate", column: "col_bmcrf_vip_date__c", type: "timestamp" },
  {
    key: "changeOwner",
    column: "col_ownerid",
    type: "text",
    note: "Owner's Salesforce id, not a name",
  },
  // TODO(mapping): weakest guess. Figma shows "Commercial: No"; no column is named "commercial".
  {
    key: "commercial",
    column: "col_bmcrf_is_commercial_approval_required__c",
    type: "boolean",
    note: `${PROVISIONAL} "Commercial" (weakest guess)`,
  },
] as const satisfies readonly FieldDef[];

/**
 * CCPP tab, in Figma column order. The 30 headers were read from the Figma CCPP table (Nov 27);
 * each matches a tbl_ros_ccpp column by name, except "CBS OBS Question" (see its note).
 * TODO(mapping): Rohan to confirm, above all the CBS pair.
 */
export const RSO_CCPP_FIELDS = [
  { key: "id", column: "col_id", type: "text" },
  { key: "cuit", column: "col_bmcrf_cuit__c", type: "text" },
  { key: "ccpp", column: "col_bmcrf_ccpp__c", type: "text" },
  { key: "countryStation", column: "col_bmcrf_country_station__c", type: "text" },
  { key: "tpDoc", column: "col_bmcrf_tp_doc__c", type: "text" },
  { key: "nroDoc", column: "col_bmcrf_nro_doc__c", type: "text" },
  { key: "dtDeparture", column: "col_bmcrf_dt_departure__c", type: "text", note: "VARCHAR" },
  { key: "dtRecep", column: "col_bmcrf_dt_recep__c", type: "text", note: "VARCHAR, e.g. 7/15/20" },
  { key: "origin", column: "col_bmcrf_no_origin__c", type: "text", note: 'Figma "NO ORIGIN"' },
  {
    key: "destination",
    column: "col_bmcrf_no_destination__c",
    type: "text",
    note: 'Figma "NO DESTINATION"',
  },
  { key: "product", column: "col_bmcrf_no_prod__c", type: "text", note: 'Figma "NO PROD"' },
  { key: "carrier", column: "col_bmcrf_no_carrier__c", type: "text", note: 'Figma "NO CARRIER"' },
  { key: "truckLicensePlate", column: "col_bmcrf_truck_license_plate__c", type: "text" },
  { key: "trailerLicensePlate", column: "col_bmcrf_trailer_license_plate__c", type: "text" },
  { key: "kmSoe", column: "col_bmcrf_km_soe__c", type: "number" },
  { key: "tnSoe", column: "col_bmcrf_tn_soe__c", type: "number" },
  { key: "unitPriceSoe", column: "col_bmcrf_unitprice_soe__c", type: "number" },
  { key: "kmFc", column: "col_bmcrf_km_fc__c", type: "number" },
  { key: "tnFc", column: "col_bmcrf_tn_fc__c", type: "number" },
  { key: "unitPriceFc", column: "col_bmcrf_unitprice_fc__c", type: "number" },
  { key: "observation", column: "col_bmcrf_observation__c", type: "text" },
  { key: "cbsObservation", column: "col_bmcrf_cbs_observation__c", type: "text" },
  // TODO(mapping): FP's sheet maps "CBS OBS Question" to col_bmcrf_cbs_question_answers__c, but this
  // table also shows "CBS QUESTION ANS", which matches that column by name. This is the remaining CBS column.
  {
    key: "cbsObsQuestion",
    column: "col_bmcrf_ccpp_cbs_observation__c",
    type: "text",
    note: "Provisional: no column is named after this header",
  },
  { key: "transfer", column: "col_bmcrf_transfer__c", type: "text" },
  { key: "subtotalLine", column: "col_bmcrf_subtotal_line__c", type: "numeric" },
  { key: "kmDifference", column: "col_bmcrf_km_difference__c", type: "number" },
  { key: "tnDifference", column: "col_bmcrf_tn_difference__c", type: "number" },
  { key: "priceDifference", column: "col_bmcrf_price_difference__c", type: "numeric" },
  { key: "cbsQuestionAnswers", column: "col_bmcrf_cbs_question_answers__c", type: "text" },
  { key: "adminObservation", column: "col_bmcrf_admin_observation__c", type: "text" },
  { key: "commercialObservation", column: "col_bmcrf_commercial_observation__c", type: "text" },
] as const satisfies readonly FieldDef[];

export const RSO_APP = defineInvoiceApp({
  code: "rso",
  schemaPrefix: "Rso",
  tag: "Rosario GO",
  tables: { invoice: "tbl_ros_invoice", ccpp: "tbl_ros_ccpp" },
  listFields: RSO_LIST_FIELDS,
  defaultSort: { key: "emailReceptionDate", dir: "desc" },
  filters: RSO_FILTERS,
  detailFields: RSO_DETAIL_FIELDS,
  ccppFields: RSO_CCPP_FIELDS,
  email: {
    from: "col_bmcrf_clientemail__c",
    subject: "col_bmcrf_emailsubject__c",
    body: "col_bmcrf_emaildescription__c",
    receivedAt: "col_bmcrf_email_reception_date__c",
  },
  ccppPageSize: 8,
});
