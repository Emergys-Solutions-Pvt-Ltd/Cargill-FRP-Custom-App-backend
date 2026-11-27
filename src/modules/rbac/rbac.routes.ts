import { Router } from "express";
import { authenticateJwt } from "../../middlewares/auth.middleware.js";
import { authorize } from "../../middlewares/authorize.middleware.js";
import { validate } from "../../middlewares/validate.middleware.js";
import { addUser, deleteUsers, editUser, getUsers } from "./rbac.controller.js";
import {
  addUserSchema,
  deleteUsersSchema,
  editUserSchema,
  getUsersSchema,
} from "./rbac.validation.js";

const router: Router = Router();

/** The Admin panel is for sysadmins only (who in turn don't see the three apps). */
const admin = [authenticateJwt, authorize("sysadmin")];

/**
 * @swagger
 * /rbac/get-users:
 *   post:
 *     summary: Admin — list users (search, role filter, sort, pagination)
 *     description: >
 *       There is no app filter: every `user` sees all three apps, and tbl_app_user has no
 *       per-app assignment.
 *     tags: [Admin]
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             additionalProperties: false
 *             properties:
 *               page: { type: integer, minimum: 1, default: 1 }
 *               pageSize: { type: integer, minimum: 1, maximum: 100, default: 8 }
 *               globalSearch:
 *                 type: string
 *                 maxLength: 200
 *                 description: >-
 *                   Searches name, email, phone and role. Every word must match the start of a word,
 *                   ignoring case: "gui pal" finds Guido Paladino, "cargill" finds every @cargill address.
 *               role: { type: string, enum: [sysadmin, user] }
 *               sort:
 *                 type: array
 *                 maxItems: 5
 *                 description: Applied in order. Default createdAt desc.
 *                 items:
 *                   type: object
 *                   required: [col, dir]
 *                   properties:
 *                     col: { type: string, enum: [userName, email, role, workLocation, createdAt, lastLoginAt] }
 *                     dir: { type: string, enum: [asc, desc] }
 *           example: { page: 1, pageSize: 8, globalSearch: "guido", role: "user", sort: [{ col: "userName", dir: "asc" }] }
 *     responses:
 *       200:
 *         description: One page of users
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Users fetched successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     users:
 *                       type: array
 *                       items: { $ref: '#/components/schemas/AppUser' }
 *                     pagination: { $ref: '#/components/schemas/Pagination' }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/get-users", ...admin, validate(getUsersSchema), getUsers);

/**
 * @swagger
 * /rbac/add-user:
 *   post:
 *     summary: Admin — add a user
 *     description: Admins can add other admins. Email and user name must be unique (case-insensitive).
 *     tags: [Admin]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [roleCode, userName, email]
 *             properties:
 *               roleCode:
 *                 type: string
 *                 enum: [sysadmin, user]
 *                 description: '"Admin" in the UI is `sysadmin`. Case-insensitive; stored lowercase.'
 *               userName: { type: string, maxLength: 100, example: "John Smith" }
 *               email: { type: string, format: email, maxLength: 320, example: "john.smith@cargill.com" }
 *               phoneNo:
 *                 type: string
 *                 description: Optional. 7–15 digits, optionally starting with +; spaces and hyphens are removed.
 *                 example: "+91 7876564534"
 *               workLocation: { type: string, maxLength: 50 }
 *     responses:
 *       200:
 *         description: User created
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "User added successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     userId: { type: string, example: "4" }
 *                     userGuid: { type: string, format: uuid }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       409:
 *         description: Email or user name already in use
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/add-user", ...admin, validate(addUserSchema), addUser);

/**
 * @swagger
 * /rbac/edit-user:
 *   post:
 *     summary: Admin — update a user's name, phone or work location
 *     description: Role and email can't be changed. An empty phone or work location clears it.
 *     tags: [Admin]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userId]
 *             minProperties: 2
 *             properties:
 *               userId: { type: integer, example: 2 }
 *               userName: { type: string, maxLength: 100, example: "Guido Paladino" }
 *               phoneNo:
 *                 type: string
 *                 description: 7–15 digits, optionally starting with +; spaces and hyphens are removed. Empty clears it.
 *               workLocation: { type: string, maxLength: 50 }
 *     responses:
 *       200:
 *         description: User updated
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "User updated successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     userId: { type: string, example: "2" }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404:
 *         description: No such user
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       409:
 *         description: User name already in use
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       422: { $ref: '#/components/responses/ValidationError' }
 */
router.post("/edit-user", ...admin, validate(editUserSchema), editUser);

/**
 * @swagger
 * /rbac/delete-users:
 *   post:
 *     summary: Admin — permanently delete the selected users
 *     description: >
 *       Hard delete, all or nothing: if any id doesn't exist, nothing is deleted (404).
 *       The list can't include the caller, so at least one admin always remains.
 *       Download history rows keep the deleted user's id and name.
 *     tags: [Admin]
 *     requestBody:
 *       required: true
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             required: [userIds]
 *             properties:
 *               userIds:
 *                 type: array
 *                 minItems: 1
 *                 maxItems: 100
 *                 uniqueItems: true
 *                 items: { type: integer }
 *                 example: [2, 3]
 *     responses:
 *       200:
 *         description: Users deleted
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 success: { type: boolean, example: true }
 *                 message: { type: string, example: "Users deleted successfully." }
 *                 data:
 *                   type: object
 *                   properties:
 *                     deletedUserIds: { type: array, items: { type: string }, example: ["2", "3"] }
 *       401: { $ref: '#/components/responses/Unauthorized' }
 *       403: { $ref: '#/components/responses/Forbidden' }
 *       404:
 *         description: At least one id doesn't exist; nothing was deleted
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 *       422:
 *         description: Validation error, or the list includes the caller
 *         content:
 *           application/json:
 *             schema: { $ref: '#/components/schemas/ApiError' }
 */
router.post("/delete-users", ...admin, validate(deleteUsersSchema), deleteUsers);

export default router;
