import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { createAttachmentLink, fetchDownloadHistory } from "./attachments.service.js";
import type { DownloadHistoryBody, FileLinkBody, FileLinkError } from "./attachments.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

const FILE_LINK_ERRORS: Record<FileLinkError, MessageConfig> = {
  ATTACHMENT_NOT_FOUND: MESSAGES.attachmentNotFound,
  FILE_NOT_FOUND: MESSAGES.fileNotFound,
};

/**
 * POST /attachments/get-link
 * Body: { attachmentId, disposition = "inline" }. A download (`attachment`) is recorded.
 */
export const getAttachmentLink = handler<FileLinkBody>(async (req, res) => {
  const { userId, userName } = req.user ?? {};
  if (!userId || !userName) return res.sendResponse(MESSAGES.unauthorized);

  const result = await createAttachmentLink(req.body, { userId, userName });
  if (isErrorResult<FileLinkError>(result)) return res.sendResponse(FILE_LINK_ERRORS[result.error]);
  return res.sendResponse(MESSAGES.fileLinkCreated, result);
});

/**
 * POST /attachments/get-download-history
 * Body: { attachmentId, page = 1, pageSize = 10 }.
 */
export const getDownloadHistory = handler<DownloadHistoryBody>(async (req, res) => {
  const result = await fetchDownloadHistory(req.body);
  if (!result) return res.sendResponse(MESSAGES.attachmentNotFound);
  return res.sendResponse(MESSAGES.downloadHistoryFetched, result);
});
