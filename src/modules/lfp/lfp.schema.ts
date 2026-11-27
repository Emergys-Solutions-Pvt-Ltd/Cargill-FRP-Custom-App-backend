import { createInvoiceSchemas } from "../invoice-common/invoice-common.schema.js";
import { LFP_APP } from "./lfp.fields.js";

/** Request schemas for /lfp/*, generated from the LFP definition (filters, sortable columns, CCPP page size). */
export const lfpSchemas = createInvoiceSchemas(LFP_APP);
