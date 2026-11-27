import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { fpHandlers } from "./fp.controller.js";
import { fpSchemas } from "./fp.schema.js";

const router: Router = Router();

/** The three FRP apps are for app users; admins only see the Admin panel. */
const appUser = [authenticateJwt, authorize("user")];

/**
 * @swagger
 * /fp/get-invoices:
 *   post:
 *     summary: Freight Processing — landing list (search, filters, sort, pagination)
 *     tags: [Freight Processing]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/FpGetInvoicesRequest' }
 *           example: { page: 1, pageSize: 10, globalSearch: "jubecar", status: ["Settled"], invoiceDateFrom: "2026-07-01", invoiceDateTo: "2026-07-31", sort: [{ col: "receptionDate", dir: "desc" }] }
 *     responses:
 *       200:
 *         description: One page of invoices
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Invoices fetched successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     invoices:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/FpInvoiceListRow' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-invoices", ...appUser, validate(fpSchemas.list), fpHandlers.getInvoices);

/**
 * @swagger
 * /fp/get-filter-options:
 *   post:
 *     summary: Freight Processing — values for one filter dropdown
 *     description: >
 *       Distinct values of `filterKey` among invoices matching the search and the *other* filters
 *       in the body, sorted, at most 1000 (`truncated` is true if there were more).
 *     tags: [Freight Processing]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/FpFilterOptionsRequest' }
 *           example: { filterKey: "status", stage: ["Approved"] }
 *     responses:
 *       200:
 *         description: Dropdown values
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Filter options fetched successfully." }
 *                 data: { $ref: '#/components/schemas/FilterOptions' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post(
  "/get-filter-options",
  ...appUser,
  validate(fpSchemas.filterOptions),
  fpHandlers.getFilterOptions,
);

/**
 * @swagger
 * /fp/get-invoice-details:
 *   post:
 *     summary: Freight Processing — invoice Details tab
 *     tags: [Freight Processing]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/InvoiceIdRequest' }
 *           example: { id: "a0FRP0000000000001" }
 *     responses:
 *       200:
 *         description: Invoice details
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Invoice details fetched successfully." }
 *                 data: { $ref: '#/components/schemas/FpInvoiceDetails' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/InvoiceNotFound' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post(
  "/get-invoice-details",
  ...appUser,
  validate(fpSchemas.invoiceId),
  fpHandlers.getInvoiceDetails,
);

/**
 * @swagger
 * /fp/get-ccpp:
 *   post:
 *     summary: Freight Processing — invoice CCPP tab (paginated)
 *     tags: [Freight Processing]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CcppPageRequest' }
 *           example: { id: "a0FRP0000000000001", page: 2, pageSize: 8 }
 *     responses:
 *       200:
 *         description: One page of CCPP lines, ordered by CCPP name
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "CCPP lines fetched successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     ccpp:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/FpCcppRow' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/InvoiceNotFound' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-ccpp", ...appUser, validate(fpSchemas.ccpp), fpHandlers.getCcpp);

/**
 * @swagger
 * /fp/get-email:
 *   post:
 *     summary: Freight Processing — the email the invoice arrived with
 *     tags: [Freight Processing]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/InvoiceIdRequest' }
 *           example: { id: "a0FRP0000000000001" }
 *     responses:
 *       200:
 *         description: Sender, subject, body and reception date (no To/Cc columns in this app)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Invoice email fetched successfully." }
 *                 data: { $ref: '#/components/schemas/InvoiceEmail' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/InvoiceNotFound' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-email", ...appUser, validate(fpSchemas.invoiceId), fpHandlers.getEmail);

/**
 * @swagger
 * /fp/get-attachments:
 *   post:
 *     summary: Freight Processing — files attached to an invoice
 *     description: Newest first. Open or download one with /attachments/get-link.
 *     tags: [Freight Processing]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/InvoiceIdRequest' }
 *           example: { id: "a0FRP0000000000001" }
 *     responses:
 *       200:
 *         description: The invoice's attachments (empty list if none)
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Attachments fetched successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     attachments:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/AttachmentRow' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/InvoiceNotFound' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post(
  "/get-attachments",
  ...appUser,
  validate(fpSchemas.invoiceId),
  fpHandlers.getAttachments,
);

export default router;
