import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getAttachmentLink, getDownloadHistory } from "./attachments.controller.js";
import { downloadHistorySchema, fileLinkSchema } from "./attachments.schema.js";

const router: Router = Router();

const appUser = [authenticateJwt, authorize("user")];

/**
 * @swagger
 * /attachments/get-link:
 *   post:
 *     summary: Short-lived link to preview or download an invoice attachment
 *     description: >
 *       Works for attachments of Rosario GO, Freight Processing and LATAM invoices (ids come from
 *       `/{app}/get-attachments`). The URL needs no bearer token and can be used directly as an
 *       iframe `src` (`inline`) or a download link (`attachment`); it expires at `expiresAt`.
 *       Requesting a download link records it in the download history; previews aren't recorded.
 *     tags: [Attachments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [attachmentId]
 *             properties:
 *               attachmentId: { type: string, example: "00PFRP000000000001" }
 *               disposition: { type: string, enum: [inline, attachment], default: inline }
 *     responses:
 *       200:
 *         description: The link
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "File link created successfully." }
 *                 data: { $ref: '#/components/schemas/AttachmentLink' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404:
 *         description: No such attachment on an FRP invoice, or it has no stored file
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             examples:
 *               attachment:
 *                 summary: No such attachment
 *                 value: { success: false, message: "Attachment not found." }
 *               file:
 *                 summary: The attachment has no stored file
 *                 value: { success: false, message: "File not found." }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-link", ...appUser, validate(fileLinkSchema), getAttachmentLink);

/**
 * @swagger
 * /attachments/get-download-history:
 *   post:
 *     summary: Who downloaded an attachment, and when
 *     description: Newest first. `pagination.total` is the number of downloads ("N downloads").
 *     tags: [Attachments]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [attachmentId]
 *             properties:
 *               attachmentId: { type: string, example: "00PFRP000000000001" }
 *               page: { type: integer, minimum: 1, default: 1 }
 *               pageSize: { type: integer, minimum: 1, maximum: 100, default: 10 }
 *     responses:
 *       200:
 *         description: One page of the history
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Download history fetched successfully." }
 *                 data: { $ref: '#/components/schemas/DownloadHistory' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404:
 *         description: No such attachment on an FRP invoice
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             example: { success: false, message: "Attachment not found." }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post(
  "/get-download-history",
  ...appUser,
  validate(downloadHistorySchema),
  getDownloadHistory,
);

export default router;
