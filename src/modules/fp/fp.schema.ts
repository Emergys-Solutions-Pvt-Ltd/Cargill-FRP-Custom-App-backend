import { createInvoiceSchemas } from "../invoice-common/invoice-common.schema.js";
import { FP_APP } from "./fp.fields.js";

/** Request schemas for /fp/*, generated from the FP definition (filters, sortable columns, CCPP page size). */
export const fpSchemas = createInvoiceSchemas(FP_APP);
