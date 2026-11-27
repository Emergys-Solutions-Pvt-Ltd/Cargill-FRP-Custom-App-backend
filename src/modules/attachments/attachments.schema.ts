import Joi from "joi";
import type { DownloadHistoryBody, FileLinkBody } from "./attachments.types.js";

/** tbl_attachment.col_id: a Salesforce id (VARCHAR(50) in the DDL). */
const attachmentId = () =>
  Joi.string()
    .trim()
    .max(50)
    .pattern(/^[A-Za-z0-9]+$/)
    .required()
    .messages({ "string.pattern.base": "{{#label}} must be letters and digits only" });

/** POST /attachments/get-link */
export const fileLinkSchema = Joi.object<FileLinkBody>({
  attachmentId: attachmentId(),
  disposition: Joi.string().valid("inline", "attachment").default("inline"),
});

/** POST /attachments/get-download-history */
export const downloadHistorySchema = Joi.object<DownloadHistoryBody>({
  attachmentId: attachmentId(),
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(10),
});
