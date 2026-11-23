import { Router } from "express";
import { addUser, getUsers, editUser } from "./rbac.controller.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { addUserSchema, getUsersSchema, editUserSchema } from "./rbac.validation.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
const router: Router = Router();

const ROLES = {
  ADMIN: ["sysadmin"],
  NON_ADMIN: ["user"],
} as const;

/**
 * @swagger
 * /rbac/add-user:
 *   post:
 *     summary: Add a new user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleCode, userName, email, departmentId]
 *             properties:
 *               roleCode:
 *                 type: string
 *                 enum: [SYSADMIN, USER]
 *                 example: "USER"
 *               userName:
 *                 type: string
 *                 example: "John Doe"
 *               email:
 *                 type: string
 *                 format: email
 *                 example: "john.doe@example.com"
 *               phoneNo:
 *                 type: string
 *                 example: "+1234567890"
 *               departmentId:
 *                 type: integer
 *                 example: 1
 *               assignedGroupIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1]
 *               assignedQueueIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: User created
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
  "/add-user",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(addUserSchema),
  addUser,
);

/**
 * @swagger
 * /rbac/get-users:
 *   post:
 *     summary: Get all users
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               departmentId:
 *                 type: integer
 *                 example: 1
 *     responses:
 *       200:
 *         description: Users returned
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
  "/get-users",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getUsersSchema),
  getUsers,
);

/**
 * @swagger
 * /rbac/edit-user:
 *   post:
 *     summary: Partially update a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId]
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 42
 *               userName:
 *                 type: string
 *                 example: "Jane Doe"
 *               roleCode:
 *                 type: string
 *                 enum: [SYSADMIN, USER]
 *                 example: "USER"
 *               phoneNo:
 *                 type: string
 *                 example: "+1234567890"
 *               workLocation:
 *                 type: string
 *                 example: "New York"
 *     responses:
 *       200:
 *         description: User updated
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
  "/edit-user",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(editUserSchema),
  editUser,
);

export default router;
