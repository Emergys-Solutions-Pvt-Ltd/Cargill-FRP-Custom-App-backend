import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { rsoHandlers } from "./rso.controller.js";
import { rsoSchemas } from "./rso.schema.js";

const router: Router = Router();

/** The three FRP apps are for app users; admins only see the Admin panel. */
const appUser = [authenticateJwt, authorize("user")];

/**
 * @swagger
 * /rso/get-invoices:
 *   post:
 *     summary: Rosario GO — landing list (search, filters, sort, pagination)
 *     tags: [Rosario GO]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RsoGetInvoicesRequest' }
 *           example: { page: 1, pageSize: 10, globalSearch: "jubecar", status: ["Settled"], invoiceDateFrom: "2026-07-01", invoiceDateTo: "2026-07-31", sort: [{ col: "emailReceptionDate", dir: "desc" }] }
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
 *                       items: { $ref: '#/components/schemas/RsoInvoiceListRow' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-invoices", ...appUser, validate(rsoSchemas.list), rsoHandlers.getInvoices);

/**
 * @swagger
 * /rso/get-filter-options:
 *   post:
 *     summary: Rosario GO — values for one filter dropdown
 *     description: >
 *       Distinct values of `filterKey` among invoices matching the search and the *other* filters
 *       in the body, sorted, at most 1000 (`truncated` is true if there were more).
 *     tags: [Rosario GO]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/RsoFilterOptionsRequest' }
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
  validate(rsoSchemas.filterOptions),
  rsoHandlers.getFilterOptions,
);

/**
 * @swagger
 * /rso/get-invoice-details:
 *   post:
 *     summary: Rosario GO — invoice Details tab
 *     tags: [Rosario GO]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/InvoiceIdRequest' }
 *           example: { id: "a0ROS0000000000001" }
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
 *                 data: { $ref: '#/components/schemas/RsoInvoiceDetails' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/InvoiceNotFound' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post(
  "/get-invoice-details",
  ...appUser,
  validate(rsoSchemas.invoiceId),
  rsoHandlers.getInvoiceDetails,
);

/**
 * @swagger
 * /rso/get-ccpp:
 *   post:
 *     summary: Rosario GO — invoice CCPP tab (paginated)
 *     tags: [Rosario GO]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/CcppPageRequest' }
 *           example: { id: "a0ROS0000000000001", page: 2, pageSize: 8 }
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
 *                       items: { $ref: '#/components/schemas/RsoCcppRow' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404: { $ref: '#/components/responses/InvoiceNotFound' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-ccpp", ...appUser, validate(rsoSchemas.ccpp), rsoHandlers.getCcpp);

/**
 * @swagger
 * /rso/get-email:
 *   post:
 *     summary: Rosario GO — the email the invoice arrived with
 *     tags: [Rosario GO]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/InvoiceIdRequest' }
 *           example: { id: "a0ROS0000000000001" }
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
router.post("/get-email", ...appUser, validate(rsoSchemas.invoiceId), rsoHandlers.getEmail);

/**
 * @swagger
 * /rso/get-attachments:
 *   post:
 *     summary: Rosario GO — files attached to an invoice
 *     description: Newest first. Open or download one with /attachments/get-link.
 *     tags: [Rosario GO]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema: { $ref: '#/components/schemas/InvoiceIdRequest' }
 *           example: { id: "a0ROS0000000000001" }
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
  validate(rsoSchemas.invoiceId),
  rsoHandlers.getAttachments,
);

export default router;
