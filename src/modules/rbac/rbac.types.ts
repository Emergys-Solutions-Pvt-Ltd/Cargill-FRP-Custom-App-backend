import type { ErrorResult, Id } from "../../types/common.js";

// ─── Request bodies (shapes guaranteed by rbac.validation.ts) ──────────────────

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

export interface DepartmentFilterBody {
  departmentId?: number;
}

export interface EditUserBody {
  userId: number;
  userName?: string;
  roleCode?: AssignableRoleCode;
  phoneNo?: string;
  workLocation?: string;
}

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

export interface DepartmentFilterInput {
  departmentId?: Id | undefined;
}

export interface EditUserInput {
  userId: Id;
  userName?: string | undefined;
  roleCode?: string | undefined;
  phoneNo?: string | undefined;
  workLocation?: string | undefined;
  updatedBy: Id;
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

export type AddUserError =
  "EMAIL_EXISTS" | "INVALID_ROLE" | "TOO_MANY_GROUPS_FOR_USER" | "INVALID_QUEUES_FOR_USER";
export type AddUserResult = { userId: string } | ErrorResult<AddUserError>;

export type EditUserError = "USER_NOT_FOUND" | "INVALID_ROLE" | "NO_CHANGES";
export type EditUserResult = { userId: string } | ErrorResult<EditUserError>;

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
