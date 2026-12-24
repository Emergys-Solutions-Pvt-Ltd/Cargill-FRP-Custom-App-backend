import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  addUserService,
  deleteUsersService,
  editUserService,
  getUsersService,
} from "./rbac.service.js";
import type {
  AddUserBody,
  AddUserError,
  DeleteUsersBody,
  DeleteUsersError,
  EditUserBody,
  EditUserError,
  GetUsersBody,
} from "./rbac.types.js";

/** Typed handler for a JSON POST body (already validated by Joi). */
const handler = <Body>(...args: Parameters<typeof asyncWrapper<ParamsDictionary, unknown, Body>>) =>
  asyncWrapper<ParamsDictionary, unknown, Body>(...args);

// ─── Error code → response message maps (exhaustive by type) ───────────────────

const ADD_USER_ERRORS: Record<AddUserError, MessageConfig> = {
  EMAIL_EXISTS: MESSAGES.userAlreadyExists,
  USER_NAME_EXISTS: MESSAGES.userNameAlreadyExists,
};

const EDIT_USER_ERRORS: Record<EditUserError, MessageConfig> = {
  CALLER_NOT_ADMIN: MESSAGES.forbidden,
  LAST_SYSADMIN: MESSAGES.lastSysadmin,
  USER_NOT_FOUND: MESSAGES.userNotFound,
  EMAIL_EXISTS: MESSAGES.userAlreadyExists,
  USER_NAME_EXISTS: MESSAGES.userNameAlreadyExists,
  CANNOT_CHANGE_OWN_ROLE: MESSAGES.cannotChangeOwnRole,
  CANNOT_CHANGE_OWN_EMAIL: MESSAGES.cannotChangeOwnEmail,
};

const DELETE_USERS_ERRORS: Record<DeleteUsersError, MessageConfig> = {
  CALLER_NOT_ADMIN: MESSAGES.forbidden,
  LAST_SYSADMIN: MESSAGES.lastSysadmin,
  CANNOT_DELETE_SELF: MESSAGES.cannotDeleteSelf,
  USERS_NOT_FOUND: MESSAGES.usersNotFound,
};

// ─── Handlers ──────────────────────────────────────────────────────────────────

/**
 * POST /rbac/get-users
 * Body: { page, pageSize, globalSearch?, role?, sort? }
 */
export const getUsers = handler<GetUsersBody>(async (req, res) =>
  res.sendResponse(MESSAGES.usersFetched, await getUsersService(req.body)),
);

/**
 * POST /rbac/add-user
 * Body: { roleCode: "sysadmin" | "user", userName, email, phoneNo?, workLocation? }
 * Returns: { userId, userGuid }
 */
export const addUser = handler<AddUserBody>(async (req, res) => {
  const createdBy = req.user?.email;
  if (!createdBy) return res.sendResponse(MESSAGES.unauthorized);

  const result = await addUserService({ ...req.body, createdBy });
  if (isErrorResult<AddUserError>(result)) return res.sendResponse(ADD_USER_ERRORS[result.error]);
  return res.sendResponse(MESSAGES.userAdded, result);
});

/**
 * POST /rbac/edit-user
 * Body: { userId, roleCode?, userName?, email?, phoneNo?, workLocation? } — at least one field.
 * An admin can't change their own role or email.
 */
export const editUser = handler<EditUserBody>(async (req, res) => {
  const updatedBy = req.user?.email;
  const callerUserId = req.user?.userId;
  if (!updatedBy || !callerUserId) return res.sendResponse(MESSAGES.unauthorized);

  const result = await editUserService({ ...req.body, updatedBy, callerUserId });
  if (isErrorResult<EditUserError>(result)) return res.sendResponse(EDIT_USER_ERRORS[result.error]);
  return res.sendResponse(MESSAGES.userUpdated, { userId: result.userId });
});

/**
 * POST /rbac/delete-users
 * Body: { userIds: (GUID | number)[] } — hard delete, all or nothing, never the caller.
 */
export const deleteUsers = handler<DeleteUsersBody>(async (req, res) => {
  const callerUserId = req.user?.userId;
  if (!callerUserId) return res.sendResponse(MESSAGES.unauthorized);

  const result = await deleteUsersService(req.body.userIds, callerUserId);
  if (isErrorResult<DeleteUsersError>(result)) {
    return res.sendResponse(DELETE_USERS_ERRORS[result.error]);
  }
  return res.sendResponse(MESSAGES.usersDeleted, result);
});
