import Joi from "joi";
import type { AddUserBody, DeleteUsersBody, EditUserBody, GetUsersBody } from "./rbac.types.js";
import { USER_SORT_KEYS } from "./rbac.types.js";

/** Lengths follow gold.tbl_app_user in frp_ddl.sql, so oversize input is a 422, not a DB error. */
const userName = () => Joi.string().trim().min(1).max(100);
/** Figma shows numbers as "+91 8986578909": spaces and hyphens are accepted and stored without them. */
const phoneNo = () =>
  Joi.string()
    .trim()
    .replace(/[\s-]/g, "")
    .pattern(/^\+?[0-9]{7,15}$/)
    .messages({
      "string.pattern.base": "Mobile number must be 7–15 digits, optionally starting with +",
    });
const workLocation = () => Joi.string().trim().max(50);
/**
 * The user's GUID, which can't be guessed, or the sequential col_user_id that clients sent before
 * GUIDs were accepted. New code should send the GUID.
 */
const userId = () =>
  Joi.alternatives()
    .try(
      Joi.number().integer().positive(),
      Joi.string()
        .trim()
        .lowercase()
        .pattern(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/),
    )
    .messages({ "alternatives.match": "{{#label}} must be a user GUID or a positive integer" });
/** Case-insensitive; stored lowercase to satisfy chk_app_user_role. */
const role = () => Joi.string().trim().lowercase().valid("sysadmin", "user");
/**
 * Stored lowercase, so it matches the token's email however Entra ID cases it. The TLD isn't
 * checked against IANA's list: internal domains (e.g. *.local in development) are fine.
 */
const email = () =>
  Joi.string()
    .trim()
    .lowercase()
    .email({ tlds: { allow: false } })
    .max(320);

/** POST /rbac/get-users. Unknown keys are rejected so a misspelled filter isn't silently ignored. */
export const getUsersSchema = Joi.object<GetUsersBody>({
  page: Joi.number().integer().min(1).default(1),
  pageSize: Joi.number().integer().min(1).max(100).default(8),
  globalSearch: Joi.string().trim().max(200).allow(""),
  role: role(),
  sort: Joi.array()
    .items(
      Joi.object({
        col: Joi.string()
          .valid(...USER_SORT_KEYS)
          .required(),
        dir: Joi.string().lowercase().valid("asc", "desc").required(),
      }),
    )
    .max(5)
    .default([]),
}).prefs({ stripUnknown: false });

/** POST /rbac/add-user — "Add New User": User Role, User Name*, Email*, Mobile Number. */
export const addUserSchema = Joi.object<AddUserBody>({
  roleCode: role().required(),
  userName: userName().required(),
  email: email().required(),
  phoneNo: phoneNo().allow(""),
  workLocation: workLocation().allow(""),
});

/**
 * POST /rbac/edit-user — "Edit User": Role, User Name, Email, Mobile Number, work location.
 * Only the fields sent change, so at least one is required. Role and email can't be cleared.
 */
export const editUserSchema = Joi.object<EditUserBody>({
  userId: userId().required(),
  roleCode: role(),
  userName: userName(),
  email: email(),
  phoneNo: phoneNo().allow(""),
  workLocation: workLocation().allow(""),
})
  .or("roleCode", "userName", "email", "phoneNo", "workLocation")
  .messages({ "object.missing": "At least one field to update must be provided" });

/** POST /rbac/delete-users — the users ticked in the list. */
export const deleteUsersSchema = Joi.object<DeleteUsersBody>({
  userIds: Joi.array().items(userId()).single().min(1).max(100).unique().required(),
});
