import type { RequestHandler } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  fetchCcppPage,
  fetchFilterOptions,
  fetchInvoiceAttachments,
  fetchInvoiceDetails,
  fetchInvoiceEmail,
  fetchInvoicePage,
} from "./invoice-common.service.js";
import type {
  CcppPageBody,
  FilterOptionsBody,
  InvoiceApp,
  InvoiceIdBody,
  InvoiceListBody,
} from "./invoice-common.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

export interface InvoiceHandlers {
  /** POST /{app}/get-invoices — landing list. */
  getInvoices: RequestHandler<ParamsDictionary, unknown, InvoiceListBody>;
  /** POST /{app}/get-filter-options — one filter dropdown. */
  getFilterOptions: RequestHandler<ParamsDictionary, unknown, FilterOptionsBody>;
  /** POST /{app}/get-invoice-details — Details tab. */
  getInvoiceDetails: RequestHandler<ParamsDictionary, unknown, InvoiceIdBody>;
  /** POST /{app}/get-ccpp — CCPP tab. */
  getCcpp: RequestHandler<ParamsDictionary, unknown, CcppPageBody>;
  /** POST /{app}/get-email — the email the invoice arrived with. */
  getEmail: RequestHandler<ParamsDictionary, unknown, InvoiceIdBody>;
  /** POST /{app}/get-attachments — files attached to the invoice. */
  getAttachments: RequestHandler<ParamsDictionary, unknown, InvoiceIdBody>;
}

/** The six read endpoints of one FRP app. Missing or soft-deleted invoices answer 404. */
export const createInvoiceHandlers = (app: InvoiceApp): InvoiceHandlers => ({
  getInvoices: handler<InvoiceListBody>(async (req, res) =>
    res.sendResponse(MESSAGES.invoicesFetched, await fetchInvoicePage(app, req.body)),
  ),

  getFilterOptions: handler<FilterOptionsBody>(async (req, res) =>
    res.sendResponse(MESSAGES.filterOptionsFetched, await fetchFilterOptions(app, req.body)),
  ),

  getInvoiceDetails: handler<InvoiceIdBody>(async (req, res) => {
    const details = await fetchInvoiceDetails(app, req.body.id);
    if (!details) return res.sendResponse(MESSAGES.invoiceNotFound);
    return res.sendResponse(MESSAGES.invoiceDetailsFetched, details);
  }),

  getCcpp: handler<CcppPageBody>(async (req, res) => {
    const result = await fetchCcppPage(app, req.body);
    if (!result) return res.sendResponse(MESSAGES.invoiceNotFound);
    return res.sendResponse(MESSAGES.ccppFetched, result);
  }),

  getEmail: handler<InvoiceIdBody>(async (req, res) => {
    const email = await fetchInvoiceEmail(app, req.body.id);
    if (!email) return res.sendResponse(MESSAGES.invoiceNotFound);
    return res.sendResponse(MESSAGES.emailFetched, email);
  }),

  getAttachments: handler<InvoiceIdBody>(async (req, res) => {
    const result = await fetchInvoiceAttachments(app, req.body.id);
    if (!result) return res.sendResponse(MESSAGES.invoiceNotFound);
    return res.sendResponse(MESSAGES.attachmentsFetched, result);
  }),
});
