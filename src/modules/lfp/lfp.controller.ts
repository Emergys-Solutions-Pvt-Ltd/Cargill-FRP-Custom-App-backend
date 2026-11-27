import { createInvoiceHandlers } from "../invoice-common/invoice-common.controller.js";
import { LFP_APP } from "./lfp.fields.js";

/** Handlers for /lfp/*; the SQL and service logic are shared by the three apps (invoice-common). */
export const lfpHandlers = createInvoiceHandlers(LFP_APP);
