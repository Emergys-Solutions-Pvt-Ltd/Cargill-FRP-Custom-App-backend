import type { Request } from "express";
import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import { getRoleCodeByEmail, getUserIdByEmail } from "../../middlewares/authorize.middleware.js";
import type { MessageConfig } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import logger from "../../utils/logger.js";
import getPreSignedUrl from "../../utils/s3Utils.js";
import { getAllowedQueuesModel } from "../rbac/rbac.model.js";
import {
  fetchFilterOptions,
  fetchServiceRequestFormDetails,
  fetchSubmittedForm,
  fetchTaskDetails,
  fetchTaskFormDetails,
  fetchTicketDetails,
  fetchTickets,
  logAttachmentDownload,
  logAttachmentView,
} from "./ticket.service.js";
import type {
  DownloadBody,
  FilterOptions,
  GetFilterOptionsBody,
  GetTicketsBody,
  TicketIdBody,
} from "./ticket.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

const EMPTY_FILTER_OPTIONS: FilterOptions = {
  queue: [],
  priority: [],
  status: [],
  employee: [],
  requestor: [],
  categoryLevel1: [],
  categoryLevel2: [],
  categoryLevel3: [],
};

/**
 * Ensures the roleCode / userId the UI sent match the authenticated caller.
 * Returns false (caller should respond 403) on any mismatch.
 */
const isCallerRole = async (req: Request, roleCode: string | undefined): Promise<boolean> => {
  const dbRoleCode = await getRoleCodeByEmail(req.user?.email ?? "");
  if (!dbRoleCode || !roleCode || dbRoleCode.toLowerCase() !== roleCode.toLowerCase()) {
    logger.warn({}, "authorize: role not permitted for this route");
    return false;
  }
  return true;
};

const isCallerUser = async (
  req: Request,
  userId: string | number | undefined,
): Promise<boolean> => {
  const email = req.user?.email ?? "";
  const dbUserId = await getUserIdByEmail(email);
  if (userId === undefined || String(dbUserId) !== String(userId)) {
    logger.warn(
      { authenticatedUserId: dbUserId, requestedUserId: userId, email },
      "authorize: user do not have permission",
    );
    return false;
  }
  return true;
};

/**
 * POST /tickets/get-data
 * Body: page, pageSize, sort, userId, roleCode + filter fields (defaults applied by Joi).
 */
export const getTickets = handler<GetTicketsBody>(async (req, res) => {
  const { page, pageSize, userId, roleCode, sort, ...filters } = req.body;

  if (!(await isCallerRole(req, roleCode))) return res.sendResponse(MESSAGES.forbidden);
  if (!(await isCallerUser(req, userId))) return res.sendResponse(MESSAGES.forbidden);

  // Inject allowed queues if not explicitly provided by UI
  filters.queue = await getAllowedQueuesModel(userId!, roleCode!, filters.queue);

  if (filters.queue.length === 0) {
    return res.sendResponse(MESSAGES.ticketsFetched, {
      tickets: [],
      pagination: {
        total: 0,
        page,
        pageSize,
        totalPages: 0,
        hasNextPage: false,
        hasPrevPage: false,
      },
    });
  }

  const result = await fetchTickets({ page, pageSize, sort, ...filters });
  return res.sendResponse(MESSAGES.ticketsFetched, result);
});

/**
 * POST /tickets/get-service-request-form
 * Body: { ticketId }
 */
export const getServiceRequestFormDetails = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const ticket = await fetchServiceRequestFormDetails({ ticketId });

  if (!ticket) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.ticketDetailsFetched, ticket);
});

/**
 * POST /tickets/get-service-request-details
 * Body: { ticketId }
 * Returns all detail sections (action history, notes, incident history,
 * linked tasks, linked incidents) in one response.
 */
export const getTicketDetails = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;

  const result = await fetchTicketDetails({ ticketId });

  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * POST /tickets/get-task-form
 * Body: { ticketId }
 */
export const getTaskFormDetails = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const task = await fetchTaskFormDetails({ taskId: ticketId });
  if (!task) return res.sendResponse(MESSAGES.notFound);
  return res.sendResponse(MESSAGES.ticketDetailsFetched, task);
});

/**
 * POST /tickets/get-task-details
 * Body: { ticketId }
 */
export const getTaskDetails = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const result = await fetchTaskDetails({ taskId: ticketId });
  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * POST /tickets/get-submitted-form
 * Body: { ticketId }
 */
export const getSubmittedForm = handler<TicketIdBody>(async (req, res) => {
  const { ticketId } = req.body;
  const result = await fetchSubmittedForm({ ticketId });
  return res.sendResponse(MESSAGES.ticketDetailsFetched, result);
});

/**
 * POST /tickets/download
 * Returns a short-lived pre-signed S3 URL and logs the preview/download.
 */
export const download = handler<DownloadBody>(async (req, res) => {
  const { relativePath, attachmentId, isPreview, userId, userName, userRole } = req.body;

  try {
    if (!(await isCallerUser(req, userId))) return res.sendResponse(MESSAGES.forbidden);

    const presignedUrl = await getPreSignedUrl(relativePath);
    if (isPreview) {
      await logAttachmentView({ attachmentId, userId, userName, userRole });
    } else {
      await logAttachmentDownload({ attachmentId });
    }
    return res.sendResponse(MESSAGES.s3SignedUrl, presignedUrl);
  } catch (error) {
    const err = (error ?? {}) as { statusCode?: unknown; message?: unknown };
    const failure: MessageConfig = {
      statusFlag: false,
      statusCode:
        typeof err.statusCode === "number" && Number.isInteger(err.statusCode)
          ? err.statusCode
          : 500,
      messageText:
        (typeof err.message === "string" && err.message) || "Failed to generate pre-signed URL.",
    };
    return res.sendResponse(failure);
  }
});

/**
 * POST /tickets/get-filter-options
 * Body: same filter fields as get-data (no page/pageSize).
 * Returns dependent dropdown options scoped to the current filter selection.
 */
export const getFilterOptions = handler<GetFilterOptionsBody>(async (req, res) => {
  const { userId, roleCode, ...filters } = req.body;

  if (!(await isCallerRole(req, roleCode))) return res.sendResponse(MESSAGES.forbidden);
  if (!(await isCallerUser(req, userId))) return res.sendResponse(MESSAGES.forbidden);

  // Inject allowed queues if not explicitly provided by UI
  filters.queue = await getAllowedQueuesModel(userId!, roleCode!, filters.queue);

  if (filters.queue.length === 0) {
    return res.sendResponse(MESSAGES.filterOptionsFetched, EMPTY_FILTER_OPTIONS);
  }

  const result = await fetchFilterOptions(filters);
  return res.sendResponse(MESSAGES.filterOptionsFetched, result);
});
