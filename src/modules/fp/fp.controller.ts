import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import type { CcppPageBody, InvoiceIdBody } from "../invoice-common/invoice-common.types.js";
import { fetchFpCcpp, fetchFpInvoiceDetails } from "./fp.service.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

/**
 * POST /fp/get-invoice-details
 * Body: { id } — the invoice's record id (col_id).
 */
export const getFpInvoiceDetails = handler<InvoiceIdBody>(async (req, res) => {
  const details = await fetchFpInvoiceDetails(req.body.id);
  if (!details) return res.sendResponse(MESSAGES.invoiceNotFound);
  return res.sendResponse(MESSAGES.invoiceDetailsFetched, details);
});

/**
 * POST /fp/get-ccpp
 * Body: { id, page, pageSize } — defaults applied by Joi.
 */
export const getFpCcpp = handler<CcppPageBody>(async (req, res) => {
  const result = await fetchFpCcpp(req.body);
  if (!result) return res.sendResponse(MESSAGES.invoiceNotFound);
  return res.sendResponse(MESSAGES.ccppFetched, result);
});
