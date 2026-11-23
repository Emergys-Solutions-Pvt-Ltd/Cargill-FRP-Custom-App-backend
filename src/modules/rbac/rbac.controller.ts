import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { addUserService, editUserService, getUsersOverviewService } from "./rbac.service.js";
import type {
  AddUserBody,
  AddUserError,
  DepartmentFilterBody,
  EditUserBody,
  EditUserError,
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
  USER_NOT_FOUND: MESSAGES.userNotFound,
  INVALID_ROLE: MESSAGES.validationError,
  NO_CHANGES: MESSAGES.validationError,
  USER_NAME_EXISTS: MESSAGES.userNameAlreadyExists,
};

// ─── Handlers ──────────────────────────────────────────────────────────────────

/**
 * POST /rbac/add-user
 * Body: { roleCode: "sysadmin" | "user", userName, email, phoneNo } — all required.
 * Returns: { userGuid }
 */
export const addUser = handler<AddUserBody>(async (req, res) => {
  const { roleCode, userName, email, phoneNo } = req.body;

  // Set by authenticateJwt from the token's email claim.
  const createdBy = req.user?.email || "test@gmail.com";

  const result = await addUserService({ role: roleCode, userName, email, phoneNo, createdBy });

  if (isErrorResult<AddUserError>(result)) return res.sendResponse(ADD_USER_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.userAdded, { userGuid: result.userGuid });
});

/**
 * POST /rbac/get-users
 * Body: { departmentId? }
 */
export const getUsers = handler<DepartmentFilterBody>(async (req, res) => {
  const { departmentId } = req.body ?? {};

  const result = await getUsersOverviewService({ departmentId });
  return res.sendResponse(MESSAGES.usersFetched, result);
});

/**
 * POST /rbac/edit-user
 * Body: { userId, userName?, roleCode?, phoneNo?, workLocation? }
 */
export const editUser = handler<EditUserBody>(async (req, res) => {
  const { userId, userName, roleCode, phoneNo, workLocation } = req.body;

  // Audit email of the caller, set by authenticateJwt from the token's email claim.
  const updatedBy = req.user?.email;
  if (!updatedBy) return res.sendResponse(MESSAGES.unauthorized);

  const result = await editUserService({
    userId,
    userName,
    roleCode,
    phoneNo,
    workLocation,
    updatedBy,
  });

  if (isErrorResult<EditUserError>(result)) return res.sendResponse(EDIT_USER_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.userUpdated, { userId: result.userId });
});
