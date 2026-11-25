import Joi from "joi";
import type { CcppPageBody, InvoiceIdBody } from "./invoice-common.types.js";

/** Salesforce record id: 15 or 18 alphanumeric characters. */
export const recordId = () => Joi.string().trim().alphanum().min(15).max(18);

export const invoiceIdSchema = Joi.object<InvoiceIdBody>({
  id: recordId().required(),
});

/** CCPP page request. The Figma CCPP tab shows 8 rows per page by default. */
export const ccppPageSchema = (defaultPageSize = 8) =>
  Joi.object<CcppPageBody>({
    id: recordId().required(),
    page: Joi.number().integer().min(1).default(1),
    pageSize: Joi.number().integer().min(1).max(100).default(defaultPageSize),
  });
