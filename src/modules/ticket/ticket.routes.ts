import { Router } from "express";
import {
  getTickets,
  getServiceRequestFormDetails,
  getTicketDetails,
  getTaskFormDetails,
  getTaskDetails,
  getSubmittedForm,
  getFilterOptions,
  download,
} from "./ticket.controller.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getTicketsSchema,
  getTicketDetailsSchema,
  getFilterOptionsSchema,
  downloadSchema,
} from "./ticket.schema.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";

const router: Router = Router();

const ROLES = {
  ADMIN: ["sysadmin"],
  NON_ADMIN: ["user", "superuser"],
} as const;

/**
 * @swagger
 * /tickets/get-data:
 *   post:
 *     summary: Paginated ticket list
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             allOf:
 *               - $ref: '#/components/schemas/TicketFilters'
 *               - type: object
 *                 properties:
 *                   page:
 *                     type: integer
 *                     minimum: 1
 *                     default: 1
 *                     example: 1
 *                   pageSize:
 *                     type: integer
 *                     minimum: 1
 *                     maximum: 100
 *                     default: 10
 *                     example: 10
 *                   sort:
 *                     type: array
 *                     items:
 *                       type: object
 *                       required: [col, dir]
 *                       properties:
 *                         col:
 *                           type: string
 *                           enum: [ticketStatus, ticketOpenDate, ticketShortDesc, ticketDescription, ticketType, staffName, ticketId, clientId, ticketFormName, contact]
 *                         dir:
 *                           type: string
 *                           enum: [asc, desc]
 *     responses:
 *       200:
 *         description: Ticket list returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-data",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getTicketsSchema, "body"),
  getTickets,
);

/**
 * @swagger
 * /tickets/get-filter-options:
 *   post:
 *     summary: Get filter dropdown options
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             $ref: '#/components/schemas/TicketFilters'
 *     responses:
 *       200:
 *         description: Filter options returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-filter-options",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getFilterOptionsSchema, "body"),
  getFilterOptions,
);

/**
 * @swagger
 * /tickets/get-service-request-details:
 *   post:
 *     summary: Get ticket details
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 example: "TKT-001"
 *     responses:
 *       200:
 *         description: Ticket details returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-service-request-details",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getTicketDetails,
);

/**
 * @swagger
 * /tickets/get-service-request-form:
 *   post:
 *     summary: Get service request form details
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 example: "TKT-001"
 *     responses:
 *       200:
 *         description: Service request form returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-service-request-form",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getServiceRequestFormDetails,
);

/**
 * @swagger
 * /tickets/get-task-form:
 *   post:
 *     summary: Get task form data
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 example: "TKT-001"
 *     responses:
 *       200:
 *         description: Task form returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-task-form",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getTaskFormDetails,
);

/**
 * @swagger
 * /tickets/get-task-details:
 *   post:
 *     summary: Get task details
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 example: "TKT-001"
 *     responses:
 *       200:
 *         description: Task details returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-task-details",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getTaskDetails,
);

/**
 * @swagger
 * /tickets/get-submitted-form:
 *   post:
 *     summary: Get submitted form data for a ticket
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [ticketId]
 *             properties:
 *               ticketId:
 *                 type: string
 *                 example: "TKT-001"
 *     responses:
 *       200:
 *         description: Submitted form returned
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/get-submitted-form",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(getTicketDetailsSchema),
  getSubmittedForm,
);

/**
 * @swagger
 * /tickets/download:
 *   post:
 *     summary: Log attachment download event
 *     tags: [Tickets]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [attachmentId, relativePath, isPreview, userId, userName, userRole]
 *             properties:
 *               attachmentId:
 *                 type: string
 *                 example: "att-123"
 *               relativePath:
 *                 type: string
 *                 example: "/uploads/file.pdf"
 *               isPreview:
 *                 type: boolean
 *                 example: false
 *               userId:
 *                 type: string
 *                 example: "usr-42"
 *               userName:
 *                 type: string
 *                 example: "John Doe"
 *               userRole:
 *                 type: string
 *                 example: "USER"
 *     responses:
 *       200:
 *         description: Download logged
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/SuccessResponse'
 *       401:
 *         description: Unauthorized
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       422:
 *         description: Validation error
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 */
router.post(
  "/download",
  authenticateJwt,
  authorize(...ROLES.NON_ADMIN),
  validate(downloadSchema, "body"),
  download,
);

export default router;
