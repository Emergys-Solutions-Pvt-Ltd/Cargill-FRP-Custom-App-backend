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

/** Fallback audit user id — the JWT flow does not populate req.user.userId. */
const DEFAULT_ACTOR_ID = 1;

// ─── Error code → response message maps (exhaustive by type) ───────────────────

const ADD_USER_ERRORS: Record<AddUserError, MessageConfig> = {
  EMAIL_EXISTS: MESSAGES.userAlreadyExists,
  INVALID_ROLE: MESSAGES.validationError,
  INVALID_QUEUES_FOR_USER: MESSAGES.invalidQueuesForUser,
  TOO_MANY_GROUPS_FOR_USER: MESSAGES.tooManyGroupsForUser,
};

const EDIT_USER_ERRORS: Record<EditUserError, MessageConfig> = {
  USER_NOT_FOUND: MESSAGES.userNotFound,
  INVALID_ROLE: MESSAGES.validationError,
  NO_CHANGES: MESSAGES.validationError,
};

// ─── Handlers ──────────────────────────────────────────────────────────────────

/**
 * POST /rbac/add-user
 * Body: { roleCode, userName, email, phoneNo?, departmentIds?, assignedGroupIds?, assignedQueueIds? }
 */
export const addUser = handler<AddUserBody>(async (req, res) => {
  const {
    roleCode,
    userName,
    email,
    phoneNo,
    departmentId,
    assignedGroupIds = [], // USER → max 1
    assignedQueueIds = [], // USER only → inserted into user_queue
  } = req.body;

  const createdBy = req.user?.userId || DEFAULT_ACTOR_ID;

  const result = await addUserService({
    roleCode,
    userName,
    email,
    phoneNo,
    departmentId,
    assignedGroupIds,
    assignedQueueIds,
    createdBy,
  });

  if (isErrorResult<AddUserError>(result)) return res.sendResponse(ADD_USER_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.userAdded, { userId: result.userId });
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

  const updatedBy = req.user?.userId || DEFAULT_ACTOR_ID;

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
