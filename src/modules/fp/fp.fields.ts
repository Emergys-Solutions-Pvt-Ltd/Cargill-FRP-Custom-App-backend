import { defineInvoiceApp } from "../invoice-common/invoice-common.app.js";
import type { FieldDef, FilterDef, ListFieldDef } from "../invoice-common/invoice-common.types.js";

/**
 * Freight Processing ("super-user view") field mapping, from FRP_Custom_APP_Screen_and_field_mapping.xlsx
 * (Rohan Yerawad, Nov 25 2026), sheets "FRP Landing page", "FRP Invoice" and "FRP CCPP".
 * Fields marked TODO(mapping) are on the Figma screen but not in the sheet.
 * Types follow tbl_frp_invoice / tbl_frp_ccpp in frp_ddl.sql.
 */

/** Sheet "FRP Landing page", plus the record id and Status (Figma). */
export const FP_LIST_FIELDS = [
  { key: "id", column: "col_id", type: "text", sortable: false },
  { key: "invoiceId", column: "col_name", type: "text", searchable: true },
  {
    key: "receptionDate",
    column: "col_bmcrf_reception_date_time__c",
    type: "timestamp",
    note: "The sheet gives the API name as the column; mapped to col_bmcrf_reception_date_time__c",
  },
  { key: "emailReceptionDate", column: "col_bmcrf_email_reception_date__c", type: "timestamp" },
  {
    key: "firstInvoiceNumber",
    column: "col_bmcrf_1_invoice_number__c",
    type: "integer",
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
  // TODO(mapping): Status is a column on the Figma landing table but not in the sheet.
  {
    key: "status",
    column: "col_bmcrf_status__c",
    type: "text",
    searchable: true,
    note: "On the Figma landing table, not in the mapping sheet",
  },
] as const satisfies readonly ListFieldDef[];

/** Filter panel. Figma designs only Status; the others are optional for the frontend. */
export const FP_FILTERS = [
  { key: "status", column: "col_bmcrf_status__c", type: "text", mode: "multi" },
  { key: "stage", column: "col_bmcrf_stage__c", type: "text", mode: "multi" },
  { key: "countryStation", column: "col_bmcrf_country_stations__c", type: "text", mode: "multi" },
  {
    key: "receptionDate",
    column: "col_bmcrf_reception_date_time__c",
    type: "timestamp",
    mode: "dateRange",
  },
  {
    key: "emailReceptionDate",
    column: "col_bmcrf_email_reception_date__c",
    type: "timestamp",
    mode: "dateRange",
  },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", type: "date", mode: "dateRange" },
] as const satisfies readonly FilterDef[];

/** Sheet "FRP Invoice" (Details tab), in sheet order, plus the record id. */
export const FP_DETAIL_FIELDS = [
  { key: "id", column: "col_id", type: "text" },
  { key: "invoiceId", column: "col_name", type: "text" },
  { key: "firstInvoiceNumber", column: "col_bmcrf_1_invoice_number__c", type: "integer" },
  { key: "secondInvoiceNumber", column: "col_bmcrf_2_invoice_number__c", type: "text" },
  // TODO(mapping): the landing sheet uses BMCRF_CUIT__c, the Details sheet BMCRF_CUIT_Formula__c.
  { key: "cuit", column: "col_bmcrf_cuit_formula__c", type: "bigint" },
  { key: "vendorLegalName", column: "col_bmcrf_vendor_name__c", type: "text" },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", type: "date" },
  { key: "expiryDays", column: "col_bmcrf_expiry_days__c", type: "text", note: 'e.g. "15 Days"' },
  { key: "invoiceExpiryDate", column: "col_bmcrf_invoice_expiry_date__c", type: "timestamp" },
  { key: "supportTeam", column: "col_bmcrf_support_team__c", type: "boolean" },
  { key: "preSettlementNumber", column: "col_bmcrf_pre_settlement_number__c", type: "number" },
  { key: "creditNote", column: "col_bmcrf_credit_note__c", type: "boolean" },
  { key: "invoiceSubtotal", column: "col_bmcrf_invoice_subtotal__c", type: "number" },
  {
    key: "invoiceSubtotalWithTax",
    column: "col_bmcrf_invoice_subtotal_with_tax__c",
    type: "number",
  },
  { key: "code", column: "col_bmcrf_code__c", type: "integer" },
  { key: "invoiceNoOfLines", column: "col_bmcrf_invoice_number_of_lines__c", type: "number" },
  { key: "stage", column: "col_bmcrf_stage__c", type: "text" },
  { key: "status", column: "col_bmcrf_status__c", type: "text" },
  { key: "highPriority", column: "col_bmcrf_high_priority__c", type: "boolean" },
  { key: "totalPrice", column: "col_bmcrf_ccpp_total__c", type: "number" },
  { key: "receptionObservation", column: "col_bmcrf_observation__c", type: "text" },
  { key: "inclusionDate", column: "col_bmcrf_vip_date__c", type: "timestamp" },
  { key: "csErpApprovalDate", column: "col_bmcrf_cs_erp_approval_date__c", type: "timestamp" },
  { key: "validateDate", column: "col_bmcrf_validate_date__c", type: "timestamp" },
  {
    key: "changeOwner",
    column: "col_ownerid",
    type: "text",
    note: "Owner's Salesforce id, not a name",
  },
  { key: "fce", column: "col_bmcrf_logistica__c", type: "boolean" },
  // TODO(mapping): Country Station is on the Figma Details tab but not in the sheet.
  {
    key: "countryStation",
    column: "col_bmcrf_country_stations__c",
    type: "text",
    note: "On the Figma Details tab, not in the mapping sheet",
  },
] as const satisfies readonly FieldDef[];

/** Sheet "FRP CCPP" (CCPP tab), in sheet order, plus the record id. */
export const FP_CCPP_FIELDS = [
  { key: "id", column: "col_id", type: "text" },
  { key: "cuit", column: "col_bmcrf_cuit__c", type: "text" },
  { key: "docLegal", column: "col_bmcrf_doc_legal__c", type: "text" },
  { key: "loadFicha", column: "col_bmcrf_load_ficha__c", type: "text" },
  { key: "fecha", column: "col_bmcrf_fecha__c", type: "date" },
  { key: "bpName", column: "col_bmcrf_country_station__c", type: "text", note: '"Nomble BP"' },
  { key: "bp", column: "col_bmcrf_bp__c", type: "integer" },
  { key: "tipoOperFlete", column: "col_bmcrf_tipo_oper_flete__c", type: "text" },
  { key: "producto", column: "col_bmcrf_producto__c", type: "text" },
  { key: "emitDocLegal", column: "col_bmcrf_emit_doc_legal__c", type: "text" },
  { key: "status", column: "col_bmcrf_status__c", type: "text" },
  { key: "valor", column: "col_bmcrf_valor__c", type: "number" },
  { key: "km", column: "col_bmcrf_km_soe__c", type: "number" },
  { key: "toneladas", column: "col_bmcrf_tn_soe__c", type: "number" },
  { key: "tarifaUnitaria", column: "col_bmcrf_unitprice_soe__c", type: "number" },
  { key: "kmFc", column: "col_bmcrf_km_fc__c", type: "number" },
  { key: "toneladasFc", column: "col_bmcrf_tn_fc__c", type: "number" },
  { key: "kmDifference", column: "col_bmcrf_km_difference__c", type: "number" },
  { key: "toneladasDifference", column: "col_bmcrf_tn_difference__c", type: "number" },
  // TODO(mapping): the sheet maps "Tarifa Unitaria Difference" to BMCRF_UnitPrice_FC__c, the same
  // column as "Tarifa Unitaria FC". The DDL also has col_bmcrf_price_difference__c. Confirm with Rohan.
  {
    key: "tarifaUnitariaDifference",
    column: "col_bmcrf_unitprice_fc__c",
    type: "number",
    note: "The sheet maps this to the same column as tarifaUnitariaFc; pending confirmation",
  },
  { key: "cbsObservation", column: "col_bmcrf_cbs_observation__c", type: "text" },
  { key: "cbsObsQuestion", column: "col_bmcrf_cbs_question_answers__c", type: "text" },
  { key: "subtotal", column: "col_bmcrf_subtotal_line__c", type: "number" },
  { key: "addressTrans", column: "col_bmcrf_ab_transporte__c", type: "text" },
  { key: "tarifaUnitariaFc", column: "col_bmcrf_unitprice_fc__c", type: "number" },
] as const satisfies readonly FieldDef[];

export const FP_APP = defineInvoiceApp({
  code: "fp",
  schemaPrefix: "Fp",
  tag: "Freight Processing",
  tables: { invoice: "tbl_frp_invoice", ccpp: "tbl_frp_ccpp" },
  listFields: FP_LIST_FIELDS,
  defaultSort: { key: "receptionDate", dir: "desc" },
  filters: FP_FILTERS,
  detailFields: FP_DETAIL_FIELDS,
  ccppFields: FP_CCPP_FIELDS,
  email: {
    from: "col_bmcrf_clientemail__c",
    subject: "col_bmcrf_emailsubject__c",
    body: "col_bmcrf_emaildescription__c",
    receivedAt: "col_bmcrf_email_reception_date__c",
  },
  ccppPageSize: 8,
});
