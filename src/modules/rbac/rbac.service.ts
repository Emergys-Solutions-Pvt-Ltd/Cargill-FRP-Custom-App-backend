import type { Id } from "../../types/common.js";
import {
  addAdminModel,
  addGroupModel,
  addUserModel,
  assignGroupsToUserModel,
  assignQueuesToGroupModel,
  assignQueuesToUserModel,
  editGroupModel,
  editUserModel,
  getDepartmentStatsModel,
  getGroupDetailsModel,
  getGroupsModel,
  getQueuesModel,
  getUserDetailsModel,
  getUserGroupsModel,
  getUsersOverviewModel,
  removeGroupsFromUserModel,
  removeQueuesFromGroupModel,
  removeQueuesFromUserModel,
  toggleUserStatusModel,
} from "./rbac.model.js";
import type {
  AddGroupInput,
  AddGroupResult,
  AddUserInput,
  AddUserResult,
  AssignGroupsToUserInput,
  AssignGroupsToUserResult,
  AssignQueuesToGroupInput,
  AssignQueuesToGroupResult,
  AssignQueuesToUserInput,
  AssignQueuesToUserResult,
  DepartmentFilterInput,
  DepartmentStats,
  EditGroupInput,
  EditGroupResult,
  EditUserInput,
  EditUserResult,
  GetQueuesInput,
  GroupDetails,
  GroupIdsInput,
  GroupOverview,
  QueueRow,
  RemoveGroupsFromUserInput,
  RemoveGroupsFromUserResult,
  RemoveQueuesFromGroupInput,
  RemoveQueuesFromGroupResult,
  RemoveQueuesFromUserInput,
  RemoveQueuesFromUserResult,
  ToggleUserStatusInput,
  ToggleUserStatusResult,
  UserDetails,
  UserGroupRow,
  UserIdInput,
  UserOverview,
} from "./rbac.types.js";

const unique = <T>(values: T[]): T[] => [...new Set(values)];

/**
 * Returns department list with aggregated stats.
 * Per dept: superUserCount, userCount, groupCount.
 */
export const getDepartmentStatsService = async (
  departmentId: Id | null = null,
): Promise<DepartmentStats[]> => {
  const rows = await getDepartmentStatsModel(departmentId);

  return rows.map((dept) => ({
    departmentId: dept.departmentId,
    departmentCode: dept.departmentCode,
    departmentName: dept.departmentName,
    departmentDescription: dept.departmentDescription,
    superUserCount: Number(dept.superUserCount),
    userCount: Number(dept.userCount),
    groupCount: Number(dept.groupCount),
  }));
};

/**
 * Creates a user.
 * - SYSADMIN → admin record only (no group/queue assignments).
 * - USER / SUPERUSER → regular flow with optional group/queue assignments.
 */
export const addUserService = async ({
  roleCode,
  userName,
  email,
  phoneNo,
  departmentId,
  assignedGroupIds = [],
  assignedQueueIds = [],
  createdBy,
}: AddUserInput): Promise<AddUserResult> => {
  const role = roleCode.toLowerCase();

  if (role === "sysadmin") {
    return addAdminModel({
      roleCode: "SysAdmin",
      userName,
      email,
      phoneNo,
      createdBy,
      departmentId,
    });
  }

  if (role === "user" || role === "superuser") {
    return addUserModel({
      roleCode,
      userName,
      email,
      phoneNo,
      departmentId,
      assignedGroupIds,
      assignedQueueIds,
      createdBy,
    });
  }

  return { error: "INVALID_ROLE" };
};

/**
 * Activates or deactivates a user.
 * Returns null if userId not found.
 */
export const toggleUserStatusService = async (
  input: ToggleUserStatusInput,
): Promise<ToggleUserStatusResult | null> => (await toggleUserStatusModel(input)) ?? null;

/** Returns queues assigned to a group or, when no group is supplied, a department. */
export const getQueuesService = async (input: GetQueuesInput): Promise<QueueRow[]> =>
  getQueuesModel(input);

/** Returns users for the overview table. */
export const getUsersOverviewService = async ({
  departmentId,
}: DepartmentFilterInput = {}): Promise<{ total: number; users: UserOverview[] }> => {
  const rows = await getUsersOverviewModel({ departmentId });

  const users = rows.map((u) => ({
    userId: u.userId,
    userName: u.userName,
    email: u.email,
    phoneNo: u.phoneNo ?? null,
    workLocation: u.workLocation ?? null,
    roleCode: u.roleCode,
    roleName: u.roleName,
    departmentId: u.departmentId,
    departmentName: u.departmentName,
    groupsAssigned: Number(u.groupsAssigned),
    queuesAssigned: Number(u.queuesAssigned),
    isActive: u.isActive,
    lastLogin: u.lastLogin ?? null,
  }));

  return { total: rows.length, users };
};

/** Returns groups for the Groups overview table. */
export const getGroupsService = async ({ departmentId }: DepartmentFilterInput = {}): Promise<{
  total: number;
  groups: GroupOverview[];
}> => {
  const rows = await getGroupsModel({ departmentId });

  const groups = rows.map((g) => ({
    groupId: g.groupId,
    groupName: g.groupName,
    groupDescription: g.groupDescription ?? null,
    departmentId: g.departmentId,
    departmentName: g.departmentName,
    queuesAssigned: Number(g.queuesAssigned),
    usersAssigned: Number(g.usersAssigned),
  }));

  return { total: rows.length, groups };
};

/** Creates a new group with optional (de-duplicated) queue assignments. */
export const addGroupService = async ({
  assignedQueueIds = [],
  ...rest
}: AddGroupInput): Promise<AddGroupResult> =>
  addGroupModel({ ...rest, assignedQueueIds: unique(assignedQueueIds) });

/** Assigns queues to an existing group. Skips already-assigned queues. */
export const assignQueuesToGroupService = async ({
  queueIds,
  ...rest
}: AssignQueuesToGroupInput): Promise<AssignQueuesToGroupResult> =>
  assignQueuesToGroupModel({ ...rest, queueIds: unique(queueIds) });

/** Adds groups to an existing user. Every group must belong to the user's department. */
export const assignGroupsToUserService = async ({
  groupIds,
  ...rest
}: AssignGroupsToUserInput): Promise<AssignGroupsToUserResult> =>
  assignGroupsToUserModel({ ...rest, groupIds: unique(groupIds) });

/** Partially updates a user. Only fields present in payload are considered. */
export const editUserService = async (input: EditUserInput): Promise<EditUserResult> =>
  editUserModel(input);

/**
 * Returns full details for an array of groups:
 *   groupId, groupName, groupDescription, totalAssignedUsers (direct only),
 *   queues: [{ queueId, queueName }]
 */
export const getGroupDetailsService = async ({
  groupIds,
}: GroupIdsInput): Promise<GroupDetails[]> => {
  const rows = await getGroupDetailsModel({ groupIds });

  // Reshape flat (group × queue) rows into nested { group + queues[] }
  const groupMap = new Map<string, GroupDetails>();

  for (const row of rows) {
    let group = groupMap.get(row.groupId);
    if (!group) {
      group = {
        groupId: row.groupId,
        groupName: row.groupName,
        groupDescription: row.groupDescription ?? null,
        totalAssignedUsers: Number(row.totalAssignedUsers),
        queues: [],
      };
      groupMap.set(row.groupId, group);
    }

    if (row.queueId !== null) {
      group.queues.push({ queueId: row.queueId, queueName: row.queueName });
    }
  }

  return Array.from(groupMap.values());
};

/** Hard-deletes queue assignments from a group. */
export const removeQueuesFromGroupService = async ({
  groupId,
  queueIds,
}: RemoveQueuesFromGroupInput): Promise<RemoveQueuesFromGroupResult> =>
  removeQueuesFromGroupModel({ groupId, queueIds: unique(queueIds) });

/** Edits group name and description. */
export const editGroupService = async (input: EditGroupInput): Promise<EditGroupResult> =>
  editGroupModel(input);

/** Gets full details for a single user including profile and assigned groups. */
export const getUserDetailsService = async (userId: Id): Promise<UserDetails | null> =>
  getUserDetailsModel(userId);

/** Removes group assignments from a user. */
export const removeGroupsFromUserService = async (
  input: RemoveGroupsFromUserInput,
): Promise<RemoveGroupsFromUserResult> => removeGroupsFromUserModel(input);

/** Assigns specific queues directly to a USER (must be within the user's group pool). */
export const assignQueuesToUserService = async ({
  queueIds,
  ...rest
}: AssignQueuesToUserInput): Promise<AssignQueuesToUserResult> =>
  assignQueuesToUserModel({ ...rest, queueIds: unique(queueIds) });

/** Removes direct queue assignments from a USER. */
export const removeQueuesFromUserService = async ({
  userId,
  queueIds,
}: RemoveQueuesFromUserInput): Promise<RemoveQueuesFromUserResult> =>
  removeQueuesFromUserModel({ userId, queueIds: unique(queueIds) });

/** Fetch all groups assigned to a specific user. */
export const getUserGroupsService = async ({ userId }: UserIdInput): Promise<UserGroupRow[]> =>
  getUserGroupsModel({ userId });
