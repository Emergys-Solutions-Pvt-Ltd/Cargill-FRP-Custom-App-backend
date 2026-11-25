import type { AppTables, AssertNever, FieldDef } from "../invoice-common/invoice-common.types.js";
import type { FpCcppRow, FpInvoiceDetails } from "./fp.types.js";

/**
 * Freight Processing field mapping, from FRP_Custom_APP_Screen_and_field_mapping.xlsx
 * (Rohan Yerawad, Nov 25 2026). Change it here when the sheet changes.
 */

export const FP_TABLES: AppTables = {
  invoice: "tbl_frp_invoice",
  ccpp: "tbl_frp_ccpp",
};

/** Sheet "FRP Invoice" (Details tab), in sheet order, plus the record id. */
export const FP_DETAIL_FIELDS = [
  { key: "id", column: "col_id" },
  { key: "invoiceId", column: "col_name" },
  { key: "firstInvoiceNumber", column: "col_bmcrf_1_invoice_number__c" },
  { key: "secondInvoiceNumber", column: "col_bmcrf_2_invoice_number__c" },
  { key: "cuit", column: "col_bmcrf_cuit_formula__c" },
  { key: "vendorLegalName", column: "col_bmcrf_vendor_name__c" },
  { key: "invoiceDate", column: "col_bmcrf_invoice_date__c", kind: "date" },
  { key: "expiryDays", column: "col_bmcrf_expiry_days__c" },
  { key: "invoiceExpiryDate", column: "col_bmcrf_invoice_expiry_date__c" },
  { key: "supportTeam", column: "col_bmcrf_support_team__c" },
  { key: "preSettlementNumber", column: "col_bmcrf_pre_settlement_number__c" },
  { key: "creditNote", column: "col_bmcrf_credit_note__c" },
  { key: "invoiceSubtotal", column: "col_bmcrf_invoice_subtotal__c" },
  { key: "invoiceSubtotalWithTax", column: "col_bmcrf_invoice_subtotal_with_tax__c" },
  { key: "code", column: "col_bmcrf_code__c" },
  { key: "invoiceNoOfLines", column: "col_bmcrf_invoice_number_of_lines__c" },
  { key: "stage", column: "col_bmcrf_stage__c" },
  { key: "status", column: "col_bmcrf_status__c" },
  { key: "highPriority", column: "col_bmcrf_high_priority__c" },
  { key: "totalPrice", column: "col_bmcrf_ccpp_total__c" },
  { key: "receptionObservation", column: "col_bmcrf_observation__c" },
  { key: "inclusionDate", column: "col_bmcrf_vip_date__c" },
  { key: "csErpApprovalDate", column: "col_bmcrf_cs_erp_approval_date__c" },
  { key: "validateDate", column: "col_bmcrf_validate_date__c" },
  { key: "changeOwner", column: "col_ownerid" },
  { key: "fce", column: "col_bmcrf_logistica__c" },
] as const satisfies readonly FieldDef<keyof FpInvoiceDetails>[];

/** Sheet "FRP CCPP" (CCPP tab), in sheet order, plus the record id. */
export const FP_CCPP_FIELDS = [
  { key: "id", column: "col_id" },
  { key: "cuit", column: "col_bmcrf_cuit__c" },
  { key: "docLegal", column: "col_bmcrf_doc_legal__c" },
  { key: "loadFicha", column: "col_bmcrf_load_ficha__c" },
  { key: "fecha", column: "col_bmcrf_fecha__c", kind: "date" },
  { key: "bpName", column: "col_bmcrf_country_station__c" },
  { key: "bp", column: "col_bmcrf_bp__c" },
  { key: "tipoOperFlete", column: "col_bmcrf_tipo_oper_flete__c" },
  { key: "producto", column: "col_bmcrf_producto__c" },
  { key: "emitDocLegal", column: "col_bmcrf_emit_doc_legal__c" },
  { key: "status", column: "col_bmcrf_status__c" },
  { key: "valor", column: "col_bmcrf_valor__c" },
  { key: "km", column: "col_bmcrf_km_soe__c" },
  { key: "toneladas", column: "col_bmcrf_tn_soe__c" },
  { key: "tarifaUnitaria", column: "col_bmcrf_unitprice_soe__c" },
  { key: "kmFc", column: "col_bmcrf_km_fc__c" },
  { key: "toneladasFc", column: "col_bmcrf_tn_fc__c" },
  { key: "kmDifference", column: "col_bmcrf_km_difference__c" },
  { key: "toneladasDifference", column: "col_bmcrf_tn_difference__c" },
  // TODO(mapping): the sheet maps "Tarifa Unitaria Difference" to BMCRF_UnitPrice_FC__c, the same
  // column as "Tarifa Unitaria FC". The DDL also has col_bmcrf_price_difference__c. Confirm with Rohan.
  { key: "tarifaUnitariaDifference", column: "col_bmcrf_unitprice_fc__c" },
  { key: "cbsObservation", column: "col_bmcrf_cbs_observation__c" },
  { key: "cbsObsQuestion", column: "col_bmcrf_cbs_question_answers__c" },
  { key: "subtotal", column: "col_bmcrf_subtotal_line__c" },
  { key: "addressTrans", column: "col_bmcrf_ab_transporte__c" },
  { key: "tarifaUnitariaFc", column: "col_bmcrf_unitprice_fc__c" },
] as const satisfies readonly FieldDef<keyof FpCcppRow>[];

// Fail the build if a response field has no column mapped.
export type FpDetailFieldsComplete = AssertNever<
  Exclude<keyof FpInvoiceDetails, (typeof FP_DETAIL_FIELDS)[number]["key"]>
>;
export type FpCcppFieldsComplete = AssertNever<
  Exclude<keyof FpCcppRow, (typeof FP_CCPP_FIELDS)[number]["key"]>
>;
