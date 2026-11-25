import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { getFpCcpp, getFpInvoiceDetails } from "./fp.controller.js";
import { fpCcppSchema, fpInvoiceDetailsSchema } from "./fp.schema.js";

const router: Router = Router();

/** The three FRP apps are for app users; admins only see the Admin panel. */
const ROLES = {
  NON_ADMIN: ["user"],
} as const;

/**
 * @swagger
 * components:
 *   schemas:
 *     ApiError:
 *       type: object
 *       properties:
 *         success: { type: boolean, example: false }
 *         message: { type: string, example: "Invoice not found." }
 *     Pagination:
 *       type: object
 *       properties:
 *         total: { type: integer, example: 40 }
 *         page: { type: integer, example: 1 }
 *         pageSize: { type: integer, example: 8 }
 *         totalPages: { type: integer, example: 5 }
 *         hasNextPage: { type: boolean, example: true }
 *         hasPrevPage: { type: boolean, example: false }
 *     FpInvoiceDetails:
 *       type: object
 *       description: Details tab (gold.tbl_frp_invoice). Fields follow the FRP Invoice mapping sheet.
 *       properties:
 *         id: { type: string, example: "a0FRP0000000000001", description: "Record id (col_id)" }
 *         invoiceId: { type: string, nullable: true, example: "IN-0000407181" }
 *         firstInvoiceNumber: { type: integer, nullable: true, example: 1 }
 *         secondInvoiceNumber: { type: string, nullable: true, example: "501" }
 *         cuit: { type: string, nullable: true, example: "290318024" }
 *         vendorLegalName: { type: string, nullable: true, example: "FERREYRA PAULO HECTOR" }
 *         invoiceDate: { type: string, format: date, nullable: true, example: "2026-07-02" }
 *         expiryDays: { type: string, nullable: true, example: "15 Days" }
 *         invoiceExpiryDate: { type: string, format: date-time, nullable: true }
 *         supportTeam: { type: boolean, nullable: true }
 *         preSettlementNumber: { type: number, nullable: true, example: 4172040 }
 *         creditNote: { type: boolean, nullable: true }
 *         invoiceSubtotal: { type: number, nullable: true, example: 3602840 }
 *         invoiceSubtotalWithTax: { type: number, nullable: true, example: 4564083.4 }
 *         code: { type: integer, nullable: true, example: 1 }
 *         invoiceNoOfLines: { type: number, nullable: true, example: 3 }
 *         stage: { type: string, nullable: true, example: "Pending with VIP" }
 *         status: { type: string, nullable: true, example: "Received" }
 *         highPriority: { type: boolean, nullable: true }
 *         totalPrice: { type: number, nullable: true, example: 3659226.4 }
 *         receptionObservation: { type: string, nullable: true }
 *         inclusionDate: { type: string, format: date-time, nullable: true }
 *         csErpApprovalDate: { type: string, format: date-time, nullable: true }
 *         validateDate: { type: string, format: date-time, nullable: true }
 *         changeOwner: { type: string, nullable: true, description: "Owner's Salesforce user id" }
 *         fce: { type: boolean, nullable: true }
 *     FpCcppRow:
 *       type: object
 *       description: One CCPP line (gold.tbl_frp_ccpp). Fields follow the FRP CCPP mapping sheet.
 *       properties:
 *         id: { type: string, example: "a0CCP0010000000001" }
 *         cuit: { type: string, nullable: true }
 *         docLegal: { type: string, nullable: true }
 *         loadFicha: { type: string, nullable: true }
 *         fecha: { type: string, format: date, nullable: true }
 *         bpName: { type: string, nullable: true, description: "\"Nomble BP\" in the mapping sheet" }
 *         bp: { type: integer, nullable: true }
 *         tipoOperFlete: { type: string, nullable: true }
 *         producto: { type: string, nullable: true }
 *         emitDocLegal: { type: string, nullable: true }
 *         status: { type: string, nullable: true }
 *         valor: { type: number, nullable: true }
 *         km: { type: number, nullable: true }
 *         toneladas: { type: number, nullable: true }
 *         tarifaUnitaria: { type: number, nullable: true }
 *         kmFc: { type: number, nullable: true }
 *         toneladasFc: { type: number, nullable: true }
 *         kmDifference: { type: number, nullable: true }
 *         toneladasDifference: { type: number, nullable: true }
 *         tarifaUnitariaDifference: { type: number, nullable: true }
 *         cbsObservation: { type: string, nullable: true }
 *         cbsObsQuestion: { type: string, nullable: true }
 *         subtotal: { type: number, nullable: true }
 *         addressTrans: { type: string, nullable: true }
 *         tarifaUnitariaFc: { type: number, nullable: true }
 */

/**
 * @swagger
 * /fp/get-invoice-details:
 *   post:
 *     summary: Freight Processing — invoice Details tab
 *     tags: [Freight Processing]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id]
 *             properties:
 *               id:
 *                 type: string
 *                 description: Invoice record id (col_id), 15 or 18 characters
 *                 example: "a0FRP0000000000001"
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
 *       401:
 *         description: Missing or invalid token
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       403:
 *         description: Caller isn't an app user
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       404:
 *         description: No such invoice, or it is soft-deleted
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 */
router.post(
  "/get-invoice-details",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(fpInvoiceDetailsSchema, "body"),
  getFpInvoiceDetails,
);

/**
 * @swagger
 * /fp/get-ccpp:
 *   post:
 *     summary: Freight Processing — invoice CCPP tab (paginated)
 *     tags: [Freight Processing]
 *     security:
 *       - BearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [id]
 *             properties:
 *               id:
 *                 type: string
 *                 description: Invoice record id (col_id)
 *                 example: "a0FRP0000000000001"
 *               page: { type: integer, minimum: 1, default: 1 }
 *               pageSize: { type: integer, minimum: 1, maximum: 100, default: 8 }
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
 *       401:
 *         description: Missing or invalid token
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       403:
 *         description: Caller isn't an app user
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       404:
 *         description: No such invoice, or it is soft-deleted
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 */
router.post(
  "/get-ccpp",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(fpCcppSchema, "body"),
  getFpCcpp,
);

export default router;
