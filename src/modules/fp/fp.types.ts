/**
 * Freight Processing (FP) response shapes. Field names follow the labels in
 * FRP_Custom_APP_Screen_and_field_mapping.xlsx (sheets "FRP Invoice" and "FRP CCPP").
 * Timestamps are ISO strings in the JSON; DATE columns are `YYYY-MM-DD` strings.
 */

/** Details tab — gold.tbl_frp_invoice. */
export interface FpInvoiceDetails {
  /** Salesforce record id (col_id). */
  id: string;
  /** "Invoice ID" (col_name), e.g. IN-0000407181. */
  invoiceId: string | null;
  firstInvoiceNumber: number | null;
  secondInvoiceNumber: string | null;
  /** BIGINT in the DDL, returned as a string to keep every digit. */
  cuit: string | null;
  vendorLegalName: string | null;
  invoiceDate: string | null;
  expiryDays: string | null;
  invoiceExpiryDate: Date | null;
  supportTeam: boolean | null;
  preSettlementNumber: number | null;
  creditNote: boolean | null;
  invoiceSubtotal: number | null;
  invoiceSubtotalWithTax: number | null;
  code: number | null;
  invoiceNoOfLines: number | null;
  stage: string | null;
  status: string | null;
  highPriority: boolean | null;
  totalPrice: number | null;
  receptionObservation: string | null;
  inclusionDate: Date | null;
  csErpApprovalDate: Date | null;
  validateDate: Date | null;
  /** Owner's Salesforce user id (col_ownerid), not a name. */
  changeOwner: string | null;
  fce: boolean | null;
}

/** CCPP tab — gold.tbl_frp_ccpp. */
export interface FpCcppRow {
  /** Salesforce record id (col_id). */
  id: string;
  cuit: string | null;
  docLegal: string | null;
  loadFicha: string | null;
  fecha: string | null;
  /** "Nomble BP" in the mapping sheet. */
  bpName: string | null;
  bp: number | null;
  tipoOperFlete: string | null;
  producto: string | null;
  emitDocLegal: string | null;
  status: string | null;
  valor: number | null;
  km: number | null;
  toneladas: number | null;
  tarifaUnitaria: number | null;
  kmFc: number | null;
  toneladasFc: number | null;
  kmDifference: number | null;
  toneladasDifference: number | null;
  tarifaUnitariaDifference: number | null;
  cbsObservation: string | null;
  cbsObsQuestion: string | null;
  subtotal: number | null;
  addressTrans: string | null;
  tarifaUnitariaFc: number | null;
}
