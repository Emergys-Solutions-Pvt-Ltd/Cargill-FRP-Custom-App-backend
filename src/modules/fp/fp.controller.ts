import { createInvoiceHandlers } from "../invoice-common/invoice-common.controller.js";
import { FP_APP } from "./fp.fields.js";

/** Handlers for /fp/*; the SQL and service logic are shared by the three apps (invoice-common). */
export const fpHandlers = createInvoiceHandlers(FP_APP);
