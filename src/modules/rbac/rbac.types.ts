import type { ErrorResult, Id } from "../../types/common.js";

// ─── Request bodies (shapes guaranteed by rbac.validation.ts) ──────────────────

export interface GetDepartmentsBody {
  departmentId?: number;
}

export interface GetDepartmentUsersBody {
  userId?: number;
  departmentId?: number;
}

export type AssignableRoleCode = "SYSADMIN" | "USER";

export interface AddUserBody {
  roleCode: AssignableRoleCode;
  userName: string;
  email: string;
  phoneNo?: string;
  departmentIds?: number[];
  /**
   * Not declared in `addUserSchema` (which declares `departmentIds`), so Joi strips it and it is
   * always undefined at runtime. Kept for parity with the JS implementation.
   */
  departmentId?: Id;
  assignedGroupIds?: number[];
  assignedQueueIds?: number[];
}

export interface ToggleUserStatusBody {
  userId: number;
  isActive: boolean;
  updatedBy?: number;
}

export interface GetQueuesBody {
  groupId?: number[];
  departmentId?: number[];
  userId?: number;
}

export interface DepartmentFilterBody {
  departmentId?: number;
}

export interface AddGroupBody {
  groupName: string;
  groupDescription?: string;
  departmentId: number;
  assignedQueueIds?: number[];
}

export interface GroupQueuesBody {
  groupId: number;
  queueIds: number[];
}

export interface UserGroupsBody {
  userId: number;
  groupIds: number[];
}

export interface UserQueuesBody {
  userId: number;
  queueIds: number[];
}

export interface EditUserBody {
  userId: number;
  userName?: string;
  roleCode?: AssignableRoleCode;
  phoneNo?: string;
  workLocation?: string;
}

export interface GetGroupDetailsBody {
  groupIds: number[];
}

export interface EditGroupBody {
  groupId: number;
  groupName?: string;
  groupDescription?: string;
}

export interface UserIdBody {
  userId: number;
}

export interface AssignDeptToUsersBody {
  userIds: number[];
  departmentId: number;
  queueIds?: number[];
}

export interface RemoveDeptsFromUserBody {
  userId: number;
  deptIds: number[];
}

export interface GetOtherDeptUsersBody {
  departmentId: number;
}

// ─── Service / model inputs ────────────────────────────────────────────────────

export interface AddUserInput {
  roleCode: string;
  userName: string;
  email: string;
  phoneNo?: string | undefined;
  departmentId?: Id | undefined;
  assignedGroupIds?: Id[];
  assignedQueueIds?: Id[];
  createdBy: Id;
}

export interface AddAdminInput {
  roleCode: string;
  userName: string;
  email: string;
  phoneNo?: string | undefined;
  departmentId?: Id | undefined;
  createdBy: Id;
}

export interface ToggleUserStatusInput {
  userId: Id;
  isActive: boolean;
  updatedBy?: Id | undefined;
}

export interface ChangeDepartmentAdminInput {
  oldAdminId?: Id | null;
  newAdminId: Id;
  departmentId: Id;
  updatedBy: Id;
}

export interface GetQueuesInput {
  groupId?: Id | Id[] | undefined;
  departmentId?: Id | Id[] | undefined;
  userId?: Id | undefined;
}

export interface DepartmentFilterInput {
  departmentId?: Id | undefined;
}

export interface AddGroupInput {
  groupName: string;
  groupDescription?: string | undefined;
  departmentId: Id;
  assignedQueueIds?: Id[];
  createdBy: Id;
}

export interface AssignQueuesToGroupInput {
  groupId: Id;
  queueIds: Id[];
  createdBy: Id;
}

export interface AssignGroupsToUserInput {
  userId: Id;
  groupIds: Id[];
  assignedBy: Id;
}

export interface RemoveGroupsFromUserInput {
  userId: Id;
  groupIds: Id[];
}

export interface EditUserInput {
  userId: Id;
  userName?: string | undefined;
  roleCode?: string | undefined;
  phoneNo?: string | undefined;
  workLocation?: string | undefined;
  updatedBy: Id;
}

export interface GroupIdsInput {
  groupIds: Id[];
}

export interface RemoveQueuesFromGroupInput {
  groupId: Id;
  queueIds: Id[];
}

export interface EditGroupInput {
  groupId: Id;
  groupName?: string | undefined;
  groupDescription?: string | undefined;
  updatedBy: Id;
}

export interface AssignQueuesToUserInput {
  userId: Id;
  queueIds: Id[];
  assignedBy: Id;
}

export interface RemoveQueuesFromUserInput {
  userId: Id;
  queueIds: Id[];
}

export interface UserIdInput {
  userId: Id;
}

// ─── DB rows (column aliases as selected) ──────────────────────────────────────
// COUNT(...) and BIGINT columns come back from pg as strings.

export interface DepartmentStatsRow {
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  departmentDescription: string | null;
  superUserCount: string;
  userCount: string;
  groupCount: string;
}

export interface QueueRow {
  queueId: string;
  queueName: string;
}

export interface UserOverviewRow {
  userId: string;
  userName: string;
  email: string;
  phoneNo: string | null;
  workLocation: string | null;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentName: string | null;
  isActive: boolean;
  lastLogin: Date | null;
  groupsAssigned: string | number;
  queuesAssigned: string | number;
  totalCount: string;
}

export interface DepartmentSupervisorRow {
  departmentId: string;
  departmentName: string;
  supervisorId: string | null;
  supervisorName: string | null;
}

export interface GroupOverviewRow {
  groupId: string;
  groupName: string;
  groupDescription: string | null;
  departmentId: string;
  departmentName: string;
  queuesAssigned: string;
  usersAssigned: string;
  totalCount: string;
}

export interface GroupDetailsRow {
  groupId: string;
  groupName: string;
  groupDescription: string | null;
  totalAssignedUsers: string;
  queueId: string | null;
  queueName: string | null;
}

export interface UserInfoRow {
  userId: string;
  userName: string;
  email: string;
  phoneNo: string | null;
  workLocation: string | null;
  createdAt: Date;
  isActive: boolean;
  roleCode: string;
  roleName: string;
  departmentId: string;
  departmentName: string;
}

export interface UserGroupRow {
  groupId: string;
  groupName: string;
}

export interface UserGroupWithQueuesRow extends UserGroupRow {
  queuesCount: string;
}

// ─── Model / service results ───────────────────────────────────────────────────

export type AddUserError =
  "EMAIL_EXISTS" | "INVALID_ROLE" | "TOO_MANY_GROUPS_FOR_USER" | "INVALID_QUEUES_FOR_USER";
export type AddUserResult = { userId: string } | ErrorResult<AddUserError>;

export interface ToggleUserStatusResult {
  userId: string;
  isActive: boolean;
  email: string;
}

export type ChangeDepartmentAdminResult =
  | { newAdminId: Id; oldAdminId: Id | null | undefined }
  | ErrorResult<"NEW_ADMIN_NOT_FOUND" | "OLD_ADMIN_NOT_FOUND">;

export type AddGroupError = "GROUP_NAME_EXISTS" | "INVALID_DEPARTMENT" | "INVALID_QUEUES";
export type AddGroupResult = { groupId: string } | ErrorResult<AddGroupError>;

export type AssignQueuesToGroupError = "GROUP_NOT_FOUND" | "INVALID_QUEUES";
export type AssignQueuesToGroupResult =
  { inserted: number | null } | ErrorResult<AssignQueuesToGroupError>;

export type AssignGroupsToUserError =
  "USER_NOT_FOUND" | "TOO_MANY_GROUPS_FOR_USER" | "INVALID_GROUPS";
export type AssignGroupsToUserResult =
  { inserted: number | null } | ErrorResult<AssignGroupsToUserError>;

export type RemoveGroupsFromUserResult = { deleted: number | null } | ErrorResult<"USER_NOT_FOUND">;

export type EditUserError = "USER_NOT_FOUND" | "INVALID_ROLE" | "NO_CHANGES";
export type EditUserResult = { userId: string } | ErrorResult<EditUserError>;

export type RemoveQueuesFromGroupResult =
  { deleted: number | null } | ErrorResult<"GROUP_NOT_FOUND">;

export type EditGroupError = "GROUP_NOT_FOUND" | "GROUP_NAME_EXISTS" | "NO_CHANGES";
export type EditGroupResult = { groupId: string } | ErrorResult<EditGroupError>;

export interface UserGroupSummary {
  groupId: string;
  groupName: string;
  queuesCount: number;
}

export interface UserDetails {
  userInfo: UserInfoRow;
  inheritedGroups: UserGroupSummary[];
}

export type AssignQueuesToUserError =
  "USER_NOT_FOUND" | "NOT_REGULAR_USER" | "INVALID_QUEUES_FOR_USER";
export type AssignQueuesToUserResult =
  { inserted: number | null } | ErrorResult<AssignQueuesToUserError>;

export type RemoveQueuesFromUserResult = { deleted: number | null } | ErrorResult<"USER_NOT_FOUND">;

// ─── Service DTOs ──────────────────────────────────────────────────────────────

export interface DepartmentStats {
  departmentId: string;
  departmentCode: string;
  departmentName: string;
  departmentDescription: string | null;
  superUserCount: number;
  userCount: number;
  groupCount: number;
}

export interface UserOverview {
  userId: string;
  userName: string;
  email: string;
  phoneNo: string | null;
  workLocation: string | null;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentName: string | null;
  groupsAssigned: number;
  queuesAssigned: number;
  isActive: boolean;
  lastLogin: Date | null;
}

export interface GroupOverview {
  groupId: string;
  groupName: string;
  groupDescription: string | null;
  departmentId: string;
  departmentName: string;
  queuesAssigned: number;
  usersAssigned: number;
}

export interface GroupDetails {
  groupId: string;
  groupName: string;
  groupDescription: string | null;
  totalAssignedUsers: number;
  queues: { queueId: string; queueName: string | null }[];
}
