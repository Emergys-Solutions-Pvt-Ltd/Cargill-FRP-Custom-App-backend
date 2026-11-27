import { createInvoiceSchemas } from "../invoice-common/invoice-common.schema.js";
import { RSO_APP } from "./rso.fields.js";

/** Request schemas for /rso/*, generated from the RSO definition (filters, sortable columns, CCPP page size). */
export const rsoSchemas = createInvoiceSchemas(RSO_APP);
