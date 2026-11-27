import { defineInvoiceApp } from "../invoice-common/invoice-common.app.js";
import type { FieldDef, FilterDef, ListFieldDef } from "../invoice-common/invoice-common.types.js";

/**
 * LATAM Freight Processing field mapping.
 *
 * TODO(mapping): PROVISIONAL. The mapping sheet covers Freight Processing only. Every field here is
 * a label read from the Figma "LATAM" screens, matched to a tbl_lfp_* column in frp_ddl.sql by name
 * and by the Freight Processing mapping. Fields that no column matches by name carry a `note`.
 * Rohan / Santosh to confirm; see docs/mapping-gaps.md.
 */

/** Figma landing table: Invoice ID | Email Reception Date | Status | 1° | 2° | Country BUSINESS | Vendor Name | TAX ID. */
export const LFP_LIST_FIELDS = [
  { key: "id", column: "col_id", type: "text", sortable: false },
  { key: "invoiceId", column: "col_name", type: "text", searchable: true },
  { key: "emailReceptionDate", column: "col_bmcrf_email_reception_date__c", type: "timestamp" },
  { key: "status", column: "col_bmcrf_status__c", type: "text", searchable: true },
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
    key: "countryBusiness",
    column: "col_bmcrf_country_business__c",
    type: "text",
    searchable: true,
  },
  { key: "vendorName", column: "col_bmcrf_vendor_name__c", type: "text", searchable: true },
  { key: "taxId", column: "col_bmcrf_tax_id__c", type: "text", searchable: true },
] as const satisfies readonly ListFieldDef[];

/** Filter panel. Figma designs only Status; the others are optional for the frontend. */
export const LFP_FILTERS = [
  { key: "status", column: "col_bmcrf_status__c", type: "text", mode: "multi" },
  { key: "stage", column: "col_bmcrf_stage__c", type: "text", mode: "multi" },
  {
    key: "countryBusiness",
    column: "col_bmcrf_country_business__c",
    type: "text",
    mode: "multi",
  },
  {
    key: "emailReceptionDate",
    column: "col_bmcrf_email_reception_date__c",
    type: "timestamp",
    mode: "dateRange",
  },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", type: "date", mode: "dateRange" },
] as const satisfies readonly FilterDef[];

const PROVISIONAL = "Provisional mapping from the Figma label";

/**
 * Figma Details tab, in screen order. Matches the main Details screen exactly. The full-screen
 * variant also shows "Invoice Subtotal with Tax" and a second High Priority / Total Price, copied
 * from Rosario GO; tbl_lfp_invoice has no subtotal-with-tax column, so those are left out.
 */
export const LFP_DETAIL_FIELDS = [
  { key: "id", column: "col_id", type: "text" },
  { key: "invoiceId", column: "col_name", type: "text" },
  { key: "firstInvoiceNumber", column: "col_bmcrf_1_invoice_number__c", type: "integer" },
  { key: "secondInvoiceNumber", column: "col_bmcrf_2_invoice_number__c", type: "text" },
  { key: "taxId", column: "col_bmcrf_tax_id__c", type: "text" },
  { key: "vendorLegalName", column: "col_bmcrf_vendor_name__c", type: "text" },
  { key: "ab", column: "col_bmcrf_vendor_ab_number__c", type: "text", note: `${PROVISIONAL} "AB"` },
  { key: "documentType", column: "col_bmcrf_document_type__c", type: "text" },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", type: "date" },
  // TODO(mapping): guess. Figma "Application - Settlement"; VARCHAR in tbl_lfp_invoice.
  {
    key: "applicationSettlement",
    column: "col_bmcrf_settlement_date__c",
    type: "text",
    note: `${PROVISIONAL} "Application - Settlement" (guess)`,
  },
  { key: "creditNote", column: "col_bmcrf_credit_note__c", type: "boolean" },
  { key: "amount", column: "col_bmcrf_amount__c", type: "number" },
  { key: "tax", column: "col_bmcrf_tax__c", type: "number" },
  { key: "countryBusiness", column: "col_bmcrf_country_business__c", type: "text" },
  { key: "invoiceNoOfLines", column: "col_bmcrf_invoice_number_of_lines__c", type: "number" },
  { key: "highPriority", column: "col_bmcrf_high_priority__c", type: "boolean" },
  { key: "totalPrice", column: "col_bmcrf_ccpp_total__c", type: "number", note: PROVISIONAL },
  { key: "receptionObservation", column: "col_bmcrf_observation__c", type: "text" },
  { key: "stage", column: "col_bmcrf_stage__c", type: "text" },
  { key: "status", column: "col_bmcrf_status__c", type: "text" },
  { key: "additionalInformation", column: "col_bmcrf_additional_information__c", type: "text" },
  {
    key: "changeOwner",
    column: "col_ownerid",
    type: "text",
    note: "Owner's Salesforce id, not a name",
  },
] as const satisfies readonly FieldDef[];

const NO_NAME_MATCH = "Provisional: no tbl_lfp_ccpp column is named after this header";

/**
 * CCPP tab, in Figma column order. The 28 headers were read from the Figma CCPP table (Nov 27).
 * LATAM's CCPP is not FP's: it has its own trip, route and product columns. Every header matches a
 * tbl_lfp_ccpp column by name except the ones with a note. TODO(mapping): Rohan to confirm those.
 */
export const LFP_CCPP_FIELDS = [
  { key: "id", column: "col_id", type: "text" },
  { key: "taxId", column: "col_bmcrf_cuit__c", type: "text", note: NO_NAME_MATCH },
  { key: "docLegal", column: "col_bmcrf_doc_legal__c", type: "text" },
  { key: "idViaje", column: "col_bmcrf_id_viaje__c", type: "text" },
  { key: "fechaViaje", column: "col_bmcrf_fecha_viaje__c", type: "date" },
  {
    key: "countryBusiness",
    column: "col_bmcrf_country_station__c",
    type: "text",
    note: NO_NAME_MATCH,
  },
  { key: "addressBook", column: "col_bmcrf_address_book__c", type: "text" },
  { key: "transportista", column: "col_bmcrf_transportista__c", type: "text" },
  { key: "origen", column: "col_bmcrf_origen__c", type: "text" },
  { key: "producto", column: "col_bmcrf_producto__c", type: "text" },
  // TODO(mapping): no "destino" column; tbl_lfp_ccpp has both destination and no_destination.
  { key: "destino", column: "col_bmcrf_destination__c", type: "text", note: NO_NAME_MATCH },
  { key: "status", column: "col_bmcrf_status__c", type: "text" },
  { key: "codProducto", column: "col_bmcrf_cod_producto__c", type: "text" },
  { key: "km", column: "col_bmcrf_km_soe__c", type: "number" },
  { key: "toneladas", column: "col_bmcrf_tn_soe__c", type: "number" },
  { key: "tarifa", column: "col_bmcrf_unitprice_soe__c", type: "number" },
  { key: "kmFc", column: "col_bmcrf_km_fc__c", type: "number" },
  { key: "toneladasFc", column: "col_bmcrf_tn_fc__c", type: "number" },
  { key: "tarifaFc", column: "col_bmcrf_unitprice_fc__c", type: "number" },
  { key: "kmDifference", column: "col_bmcrf_km_difference__c", type: "number" },
  { key: "toneladasDifference", column: "col_bmcrf_tn_difference__c", type: "number" },
  // TODO(mapping): Rosario's Figma calls this column "PRICE DIFFERENCE". FP's sheet maps its
  // equivalent to the Tarifa FC column instead, which would show the same value twice.
  {
    key: "tarifaDifference",
    column: "col_bmcrf_price_difference__c",
    type: "number",
    note: NO_NAME_MATCH,
  },
  { key: "cbsObservation", column: "col_bmcrf_cbs_observation__c", type: "text" },
  // TODO(mapping): same CBS pair as Rosario GO; see rso.fields.ts.
  {
    key: "cbsObsQuestion",
    column: "col_bmcrf_ccpp_cbs_observation__c",
    type: "text",
    note: NO_NAME_MATCH,
  },
  { key: "subtotal", column: "col_bmcrf_subtotal_line__c", type: "number" },
  { key: "adminObservation", column: "col_bmcrf_admin_observation__c", type: "text" },
  { key: "commercialObservation", column: "col_bmcrf_commercial_observation__c", type: "text" },
  { key: "cbsQuestionAnswers", column: "col_bmcrf_cbs_question_answers__c", type: "text" },
  { key: "observation", column: "col_bmcrf_observation__c", type: "text" },
] as const satisfies readonly FieldDef[];

export const LFP_APP = defineInvoiceApp({
  code: "lfp",
  schemaPrefix: "Lfp",
  tag: "LATAM",
  tables: { invoice: "tbl_lfp_invoice", ccpp: "tbl_lfp_ccpp" },
  listFields: LFP_LIST_FIELDS,
  defaultSort: { key: "emailReceptionDate", dir: "desc" },
  filters: LFP_FILTERS,
  detailFields: LFP_DETAIL_FIELDS,
  ccppFields: LFP_CCPP_FIELDS,
  email: {
    from: "col_bmcrf_clientemail__c",
    to: "col_bmcrf_toemailaddress__c",
    cc: "col_bmcrf_ccaddress__c",
    subject: "col_bmcrf_emailsubject__c",
    body: "col_bmcrf_emaildescription__c",
    receivedAt: "col_bmcrf_email_reception_date__c",
  },
  ccppPageSize: 8,
});
