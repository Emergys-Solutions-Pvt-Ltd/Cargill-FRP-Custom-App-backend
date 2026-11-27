import { createInvoiceHandlers } from "../invoice-common/invoice-common.controller.js";
import { RSO_APP } from "./rso.fields.js";

/** Handlers for /rso/*; the SQL and service logic are shared by the three apps (invoice-common). */
export const rsoHandlers = createInvoiceHandlers(RSO_APP);
