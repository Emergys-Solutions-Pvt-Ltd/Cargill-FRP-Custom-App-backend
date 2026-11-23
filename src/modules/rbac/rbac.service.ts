import { addUserModel, editUserModel, getUsersOverviewModel } from "./rbac.model.js";
import type {
  AddUserInput,
  AddUserResult,
  DepartmentFilterInput,
  EditUserInput,
  EditUserResult,
  UserOverview,
} from "./rbac.types.js";

/** Creates a user (sysadmin or user) from the "Add New User" form. */
export const addUserService = async (input: AddUserInput): Promise<AddUserResult> =>
  addUserModel(input);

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
