import Joi from "joi";
import type { AddUserBody, DepartmentFilterBody, EditUserBody } from "./rbac.types.js";

const positiveInt = () => Joi.number().integer().positive();
const positiveIntArray = () => Joi.array().items(positiveInt());

export const addUserSchema = Joi.object<AddUserBody>({
  roleCode: Joi.string().valid("SYSADMIN", "USER").required(),
  userName: Joi.string().trim().required(),
  email: Joi.string().email().required(),
  phoneNo: Joi.string().trim().optional().allow(""),
  // User can belong to multiple departments
  departmentIds: positiveIntArray().min(1).optional(),
  // Accepted for all roles in body.
  // USER → inserted into user_group (max 1).
  assignedGroupIds: positiveIntArray().optional(),
  // USER only — assigned queues from their department pool.
  assignedQueueIds: positiveIntArray().optional(),
});

export const getUsersSchema = Joi.object<DepartmentFilterBody>({
  departmentId: positiveInt().optional(),
});

export const editUserSchema = Joi.object<EditUserBody>({
  userId: positiveInt().required(),
  userName: Joi.string().trim().optional(),
  roleCode: Joi.string().valid("SYSADMIN", "USER").optional(),
  phoneNo: Joi.string().trim().optional().allow(""),
  workLocation: Joi.string().trim().optional().allow(""),
})
  .min(2) // userId counts as 1 — at least one field to edit is required
  .messages({
    "object.min": "At least one field to update must be provided",
  });
