import { addAdminModel, addUserModel, editUserModel, getUsersOverviewModel } from "./rbac.model.js";
import type {
  AddUserInput,
  AddUserResult,
  DepartmentFilterInput,
  EditUserInput,
  EditUserResult,
  UserOverview,
} from "./rbac.types.js";

/**
 * Creates a user.
 * - SYSADMIN → admin record only (no group/queue assignments).
 * - USER → regular flow with optional group/queue assignments.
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

  if (role === "user") {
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

/** Partially updates a user. Only fields present in payload are considered. */
export const editUserService = async (input: EditUserInput): Promise<EditUserResult> =>
  editUserModel(input);
