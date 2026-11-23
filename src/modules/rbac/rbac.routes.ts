import { Router } from "express";
import {
  getDepartments,
  addUser,
  toggleUserStatus,
  getQueues,
  getUsers,
  getGroups,
  addGroup,
  addQueuesToGroup,
  assignGroupsToUser,
  removeGroupsFromUser,
  editUser,
  getGroupDetails,
  removeQueuesFromGroup,
  editGroup,
  getUserDetails,
  assignQueuesToUser,
  removeQueuesFromUser,
  getUserGroups,
} from "./rbac.controller.js";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import {
  getDepartmentsSchema,
  addUserSchema,
  toggleUserStatusSchema,
  getQueuesSchema,
  getUsersSchema,
  getGroupsSchema,
  addGroupSchema,
  addQueuesToGroupSchema,
  assignGroupsToUserSchema,
  editUserSchema,
  getGroupDetailsSchema,
  removeQueuesFromGroupSchema,
  editGroupSchema,
  getUserDetailsSchema,
  removeGroupsFromUserSchema,
  assignQueuesToUserSchema,
  removeQueuesFromUserSchema,
  getUserGroupsSchema,
} from "./rbac.validation.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
const router: Router = Router();

const ROLES = {
  ADMIN: ["sysadmin"],
  NON_ADMIN: ["user", "superuser"],
} as const;

/**
 * @swagger
 * /rbac/add-group:
 *   post:
 *     summary: Create a new group
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [groupName, departmentId]
 *             properties:
 *               groupName:
 *                 type: string
 *                 example: "Support Team"
 *               groupDescription:
 *                 type: string
 *                 example: "Handles L1 support tickets"
 *               departmentId:
 *                 type: integer
 *                 example: 1
 *               assignedQueueIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Group created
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
  "/add-group",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(addGroupSchema),
  addGroup,
);

/**
 * @swagger
 * /rbac/get-departments:
 *   post:
 *     summary: Get departments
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
 *         description: Departments returned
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
  "/get-departments",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getDepartmentsSchema),
  getDepartments,
);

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
 *                 enum: [GLOBAL_ADMIN, SUPERUSER, USER]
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
 * /rbac/toggle-user-status:
 *   post:
 *     summary: Activate or deactivate a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, isActive]
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 42
 *               isActive:
 *                 type: boolean
 *                 example: true
 *     responses:
 *       200:
 *         description: User status updated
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
  "/toggle-user-status",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(toggleUserStatusSchema),
  toggleUserStatus,
);

/**
 * @swagger
 * /rbac/get-queues:
 *   post:
 *     summary: Get queues for a group or department
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               groupId:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1]
 *               departmentId:
 *                 type: integer
 *                 example: 1
 *               userId:
 *                 type: integer
 *                 example: 42
 *     responses:
 *       200:
 *         description: Queues returned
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
  "/get-queues",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getQueuesSchema),
  getQueues,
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
 * /rbac/get-groups:
 *   post:
 *     summary: Get groups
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
 *         description: Groups returned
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
  "/get-groups",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getGroupsSchema),
  getGroups,
);

/**
 * @swagger
 * /rbac/add-queues-to-group:
 *   post:
 *     summary: Assign queues to a group
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [groupId, queueIds]
 *             properties:
 *               groupId:
 *                 type: integer
 *                 example: 1
 *               queueIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Queues assigned to group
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
  "/add-queues-to-group",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(addQueuesToGroupSchema),
  addQueuesToGroup,
);

/**
 * @swagger
 * /rbac/assign-group-to-user:
 *   post:
 *     summary: Assign groups to a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, groupIds]
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 42
 *               groupIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Groups assigned to user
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
  "/assign-group-to-user",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(assignGroupsToUserSchema),
  assignGroupsToUser,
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
 *                 enum: [GLOBAL_ADMIN, SUPERUSER, USER]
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

/**
 * @swagger
 * /rbac/get-group-details:
 *   post:
 *     summary: Get full details for one or more groups
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [groupIds]
 *             properties:
 *               groupIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Group details returned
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
  "/get-group-details",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getGroupDetailsSchema),
  getGroupDetails,
);

/**
 * @swagger
 * /rbac/remove-queues-from-group:
 *   post:
 *     summary: Remove queues from a group
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [groupId, queueIds]
 *             properties:
 *               groupId:
 *                 type: integer
 *                 example: 1
 *               queueIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Queues removed from group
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
  "/remove-queues-from-group",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(removeQueuesFromGroupSchema),
  removeQueuesFromGroup,
);

/**
 * @swagger
 * /rbac/edit-group:
 *   post:
 *     summary: Edit a group
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [groupId]
 *             properties:
 *               groupId:
 *                 type: integer
 *                 example: 1
 *               groupName:
 *                 type: string
 *                 example: "Updated Group Name"
 *               groupDescription:
 *                 type: string
 *                 example: "Updated description"
 *     responses:
 *       200:
 *         description: Group updated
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
  "/edit-group",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(editGroupSchema),
  editGroup,
);

/**
 * @swagger
 * /rbac/get-user-details:
 *   post:
 *     summary: Get details for a specific user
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
 *     responses:
 *       200:
 *         description: User details returned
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
  "/get-user-details",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getUserDetailsSchema),
  getUserDetails,
);

/**
 * @swagger
 * /rbac/remove-groups-from-user:
 *   post:
 *     summary: Remove groups from a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, groupIds]
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 42
 *               groupIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Groups removed from user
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
  "/remove-groups-from-user",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(removeGroupsFromUserSchema),
  removeGroupsFromUser,
);

/**
 * @swagger
 * /rbac/assign-queues-to-user:
 *   post:
 *     summary: Assign direct queues to a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, queueIds]
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 42
 *               queueIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Queues assigned to user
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
  "/assign-queues-to-user",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(assignQueuesToUserSchema),
  assignQueuesToUser,
);

/**
 * @swagger
 * /rbac/remove-queues-from-user:
 *   post:
 *     summary: Remove direct queue assignments from a user
 *     tags: [RBAC]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId, queueIds]
 *             properties:
 *               userId:
 *                 type: integer
 *                 example: 42
 *               queueIds:
 *                 type: array
 *                 items:
 *                   type: integer
 *                 example: [1, 2]
 *     responses:
 *       200:
 *         description: Queue assignments removed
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
  "/remove-queues-from-user",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(removeQueuesFromUserSchema),
  removeQueuesFromUser,
);

/**
 * @swagger
 * /rbac/get-user-groups:
 *   post:
 *     summary: Get all groups assigned to a user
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
 *     responses:
 *       200:
 *         description: User groups returned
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
  "/get-user-groups",
  authenticateJwt,
  authorize(...ROLES.ADMIN),
  validate(getUserGroupsSchema),
  getUserGroups,
);

export default router;
