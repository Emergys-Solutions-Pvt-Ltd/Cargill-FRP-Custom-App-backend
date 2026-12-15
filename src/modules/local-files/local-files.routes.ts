import { Router } from "express";
import { validate } from "../../middlewares/validate.middleware.js";
import { getLocalFile } from "./local-files.controller.js";
import { localFileQuerySchema } from "./local-files.schema.js";

const router: Router = Router();

/**
 * @swagger
 * /local-files:
 *   get:
 *     summary: Open an attachment stored on local disk (development only)
 *     description: >
 *       Target of the links the API returns while STORAGE_DRIVER=local. The link is signed
 *       and expires (FILE_URL_TTL_SECONDS), like an S3 presigned URL, so it needs no bearer
 *       token and can be used directly as an iframe src or download href. Returns 404 when
 *       STORAGE_DRIVER=s3.
 *     tags: [Files]
 *     security: []
 *     parameters:
 *       - in: query
 *         name: key
 *         required: true
 *         schema: { type: string }
 *         description: Storage key (tbl_attachment.col_s3relativepath)
 *         example: "frp/a0FRP0000000000001/freight-processing-invoice.pdf"
 *       - in: query
 *         name: name
 *         required: true
 *         schema: { type: string }
 *         description: File name the browser should use
 *       - in: query
 *         name: disposition
 *         required: true
 *         schema: { type: string, enum: [inline, attachment] }
 *       - in: query
 *         name: expires
 *         required: true
 *         schema: { type: integer }
 *         description: Unix time (seconds) after which the link stops working
 *       - in: query
 *         name: sig
 *         required: true
 *         schema: { type: string }
 *         description: HMAC-SHA256 of the other parameters
 *     responses:
 *       200:
 *         description: The file
 *         content:
 *           application/octet-stream:
 *             schema: { type: string, format: binary }
 *       403:
 *         description: Signature doesn't match, or the link has expired
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             example: { success: false, message: "File link is invalid or has expired." }
 *       404:
 *         description: File not found, or STORAGE_DRIVER isn't local
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             examples:
 *               file:
 *                 summary: No such file
 *                 value: { success: false, message: "File not found." }
 *               notLocal:
 *                 summary: STORAGE_DRIVER isn't local
 *                 value: { success: false, message: "Resource not found." }
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *             example:
 *               success: false
 *               message: "Validation failed. Please check the errors and try again."
 *               errors: { sig: "sig is required" }
 */
router.get("/", validate(localFileQuerySchema, "query"), getLocalFile);

export default router;
