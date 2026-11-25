import { ccppPageSchema, invoiceIdSchema } from "../invoice-common/invoice-common.schema.js";

/** POST /fp/get-invoice-details — { id } */
export const fpInvoiceDetailsSchema = invoiceIdSchema;

/** POST /fp/get-ccpp — { id, page = 1, pageSize = 8 (max 100) } */
export const fpCcppSchema = ccppPageSchema(8);
