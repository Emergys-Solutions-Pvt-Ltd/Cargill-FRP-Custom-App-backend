import type { ParamsDictionary } from "express-serve-static-core";
import { MESSAGES } from "../../constants/message.constants.js";
import type { MessageConfig } from "../../types/common.js";
import { isErrorResult } from "../../types/common.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import {
  addGroupService,
  addUserService,
  assignGroupsToUserService,
  assignQueuesToGroupService,
  assignQueuesToUserService,
  editGroupService,
  editUserService,
  getDepartmentStatsService,
  getGroupDetailsService,
  getGroupsService,
  getQueuesService,
  getUserDetailsService,
  getUserGroupsService,
  getUsersOverviewService,
  removeGroupsFromUserService,
  removeQueuesFromGroupService,
  removeQueuesFromUserService,
  toggleUserStatusService,
} from "./rbac.service.js";
import type {
  AddGroupBody,
  AddGroupError,
  AddUserBody,
  AddUserError,
  AssignGroupsToUserError,
  AssignQueuesToGroupError,
  AssignQueuesToUserError,
  DepartmentFilterBody,
  EditGroupBody,
  EditGroupError,
  EditUserBody,
  EditUserError,
  GetDepartmentsBody,
  GetGroupDetailsBody,
  GetQueuesBody,
  GroupQueuesBody,
  ToggleUserStatusBody,
  UserGroupsBody,
  UserIdBody,
  UserQueuesBody,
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

const ADD_GROUP_ERRORS: Record<AddGroupError, MessageConfig> = {
  GROUP_NAME_EXISTS: MESSAGES.groupAlreadyExists,
  INVALID_DEPARTMENT: MESSAGES.invalidDepartment,
  INVALID_QUEUES: MESSAGES.invalidQueues,
};

const ASSIGN_QUEUES_TO_GROUP_ERRORS: Record<AssignQueuesToGroupError, MessageConfig> = {
  GROUP_NOT_FOUND: MESSAGES.groupNotFound,
  INVALID_QUEUES: MESSAGES.invalidQueues,
};

const ASSIGN_GROUPS_TO_USER_ERRORS: Record<AssignGroupsToUserError, MessageConfig> = {
  USER_NOT_FOUND: MESSAGES.userNotFound,
  INVALID_GROUPS: MESSAGES.invalidGroups,
  TOO_MANY_GROUPS_FOR_USER: MESSAGES.tooManyGroupsForUser,
};

const EDIT_USER_ERRORS: Record<EditUserError, MessageConfig> = {
  USER_NOT_FOUND: MESSAGES.userNotFound,
  INVALID_ROLE: MESSAGES.validationError,
  NO_CHANGES: MESSAGES.validationError,
};

const EDIT_GROUP_ERRORS: Record<EditGroupError, MessageConfig> = {
  GROUP_NOT_FOUND: MESSAGES.groupNotFound,
  GROUP_NAME_EXISTS: MESSAGES.groupAlreadyExists,
  NO_CHANGES: MESSAGES.validationError,
};

const ASSIGN_QUEUES_TO_USER_ERRORS: Record<AssignQueuesToUserError, MessageConfig> = {
  USER_NOT_FOUND: MESSAGES.userNotFound,
  NOT_REGULAR_USER: MESSAGES.validationError,
  INVALID_QUEUES_FOR_USER: MESSAGES.invalidQueuesForUser,
};

// ─── Handlers ──────────────────────────────────────────────────────────────────

/**
 * POST /rbac/get-departments
 * Body: { departmentId? } — omit for all departments.
 */
export const getDepartments = handler<GetDepartmentsBody>(async (req, res) => {
  const { departmentId } = req.body ?? {};
  const departments = await getDepartmentStatsService(departmentId);
  return res.sendResponse(MESSAGES.departmentsFetched, departments);
});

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
    assignedGroupIds = [], // SUPERUSER → multiple, USER → max 1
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
 * POST /rbac/toggle-user-status
 * Body: { userId, isActive, updatedBy? }
 */
export const toggleUserStatus = handler<ToggleUserStatusBody>(async (req, res) => {
  const { userId, isActive, updatedBy } = req.body;

  const result = await toggleUserStatusService({ userId, isActive, updatedBy });

  if (!result) return res.sendResponse(MESSAGES.notFound);

  return res.sendResponse(MESSAGES.userStatusUpdated, result);
});

/**
 * POST /rbac/get-queues
 * Body: { groupId?, departmentId?, userId? } — groupId takes precedence.
 */
export const getQueues = handler<GetQueuesBody>(async (req, res) => {
  const { groupId, departmentId, userId } = req.body;

  const queues = await getQueuesService({ groupId, departmentId, userId });
  return res.sendResponse(MESSAGES.queuesFetched, queues);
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
 * POST /rbac/get-groups
 * Body: { departmentId? }
 */
export const getGroups = handler<DepartmentFilterBody>(async (req, res) => {
  const { departmentId } = req.body ?? {};

  const result = await getGroupsService({ departmentId });
  return res.sendResponse(MESSAGES.groupsFetched, result);
});

/**
 * POST /rbac/add-group
 * Body: { groupName, groupDescription?, departmentId, assignedQueueIds? }
 */
export const addGroup = handler<AddGroupBody>(async (req, res) => {
  const { groupName, groupDescription, departmentId, assignedQueueIds = [] } = req.body;

  const createdBy = req.user?.userId || DEFAULT_ACTOR_ID;

  const result = await addGroupService({
    groupName,
    groupDescription,
    departmentId,
    assignedQueueIds,
    createdBy,
  });

  if (isErrorResult<AddGroupError>(result)) return res.sendResponse(ADD_GROUP_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.groupAdded, { groupId: result.groupId });
});

/**
 * POST /rbac/add-queues-to-group
 * Body: { groupId, queueIds }
 */
export const addQueuesToGroup = handler<GroupQueuesBody>(async (req, res) => {
  const { groupId, queueIds = [] } = req.body;

  const createdBy = req.user?.userId || DEFAULT_ACTOR_ID;

  const result = await assignQueuesToGroupService({ groupId, queueIds, createdBy });

  if (isErrorResult<AssignQueuesToGroupError>(result)) {
    return res.sendResponse(ASSIGN_QUEUES_TO_GROUP_ERRORS[result.error]);
  }

  return res.sendResponse(MESSAGES.queuesAddedToGroup, { inserted: result.inserted });
});

/**
 * POST /rbac/assign-group-to-user
 * Body: { userId, groupIds } — existing assignments are left intact (USER: replaced).
 */
export const assignGroupsToUser = handler<UserGroupsBody>(async (req, res) => {
  const { userId, groupIds = [] } = req.body;

  const assignedBy = req.user?.userId || DEFAULT_ACTOR_ID;
  const result = await assignGroupsToUserService({ userId, groupIds, assignedBy });

  if (isErrorResult<AssignGroupsToUserError>(result)) {
    return res.sendResponse(ASSIGN_GROUPS_TO_USER_ERRORS[result.error]);
  }

  return res.sendResponse(MESSAGES.groupsAssignedToUser, { inserted: result.inserted });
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

/**
 * POST /rbac/get-group-details
 * Body: { groupIds }
 */
export const getGroupDetails = handler<GetGroupDetailsBody>(async (req, res) => {
  const { groupIds } = req.body;

  const result = await getGroupDetailsService({ groupIds });
  return res.sendResponse(MESSAGES.groupDetailsFetched, result);
});

/**
 * POST /rbac/remove-queues-from-group
 * Body: { groupId, queueIds }
 */
export const removeQueuesFromGroup = handler<GroupQueuesBody>(async (req, res) => {
  const { groupId, queueIds } = req.body;

  const result = await removeQueuesFromGroupService({ groupId, queueIds });

  if (isErrorResult(result)) return res.sendResponse(MESSAGES.groupNotFound);

  return res.sendResponse(MESSAGES.queuesRemovedFromGroup, { deleted: result.deleted });
});

/**
 * POST /rbac/edit-group
 * Body: { groupId, groupName?, groupDescription? }
 */
export const editGroup = handler<EditGroupBody>(async (req, res) => {
  const { groupId, groupName, groupDescription } = req.body;

  const updatedBy = req.user?.userId || DEFAULT_ACTOR_ID;

  const result = await editGroupService({ groupId, groupName, groupDescription, updatedBy });

  if (isErrorResult<EditGroupError>(result))
    return res.sendResponse(EDIT_GROUP_ERRORS[result.error]);

  return res.sendResponse(MESSAGES.groupUpdated, { groupId: result.groupId });
});

/**
 * POST /rbac/get-user-details
 * Body: { userId }
 */
export const getUserDetails = handler<UserIdBody>(async (req, res) => {
  const { userId } = req.body;

  const result = await getUserDetailsService(userId);

  if (!result) return res.sendResponse(MESSAGES.userNotFound);

  return res.sendResponse(MESSAGES.userDetailsFetched, result);
});

/**
 * POST /rbac/remove-groups-from-user
 * Body: { userId, groupIds }
 */
export const removeGroupsFromUser = handler<UserGroupsBody>(async (req, res) => {
  const { userId, groupIds } = req.body;

  const result = await removeGroupsFromUserService({ userId, groupIds });

  if (isErrorResult(result)) return res.sendResponse(MESSAGES.userNotFound);

  return res.sendResponse(MESSAGES.groupsRemovedFromUser, { deleted: result.deleted });
});

/**
 * POST /rbac/assign-queues-to-user
 * Body: { userId, queueIds } — queues must come from the user's own group pool.
 */
export const assignQueuesToUser = handler<UserQueuesBody>(async (req, res) => {
  const { userId, queueIds = [] } = req.body;

  const assignedBy = req.user?.userId || DEFAULT_ACTOR_ID;
  const result = await assignQueuesToUserService({ userId, queueIds, assignedBy });

  if (isErrorResult<AssignQueuesToUserError>(result)) {
    return res.sendResponse(ASSIGN_QUEUES_TO_USER_ERRORS[result.error]);
  }

  return res.sendResponse(MESSAGES.queuesAssigned, { inserted: result.inserted });
});

/**
 * POST /rbac/remove-queues-from-user
 * Body: { userId, queueIds }
 */
export const removeQueuesFromUser = handler<UserQueuesBody>(async (req, res) => {
  const { userId, queueIds } = req.body;

  const result = await removeQueuesFromUserService({ userId, queueIds });

  if (isErrorResult(result)) return res.sendResponse(MESSAGES.userNotFound);

  return res.sendResponse(MESSAGES.queueRemoved, { deleted: result.deleted });
});

/**
 * POST /rbac/get-user-groups
 * Body: { userId }
 */
export const getUserGroups = handler<UserIdBody>(async (req, res) => {
  const { userId } = req.body;
  const result = await getUserGroupsService({ userId });
  return res.sendResponse(MESSAGES.groupsFetched, result);
});
