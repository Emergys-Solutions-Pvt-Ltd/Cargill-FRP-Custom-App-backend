import Joi from "joi";
import type { AddUserBody, DepartmentFilterBody, EditUserBody } from "./rbac.types.js";

const positiveInt = () => Joi.number().integer().positive();

/** Matches the "Add New User" form: User Role, User Name*, Email*, Mobile Number*. */
export const addUserSchema = Joi.object<AddUserBody>({
  // Required; only "sysadmin" or "user" (case-insensitive, stored lowercase).
  roleCode: Joi.string().trim().lowercase().valid("sysadmin", "user").required(),
  userName: Joi.string().trim().max(255).required(),
  email: Joi.string().trim().lowercase().email().max(255).required(),
  // Digits with optional leading "+", 7–15 digits (E.164 length).
  phoneNo: Joi.string()
    .trim()
    .pattern(/^\+?[0-9]{7,15}$/)
    .required()
    .messages({
      "string.pattern.base": "Mobile number must be 7–15 digits, optionally starting with +",
    }),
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
