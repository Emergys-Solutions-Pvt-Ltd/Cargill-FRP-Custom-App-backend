import type { AppRole } from "../../types/auth.js";
import type { ErrorResult, Id } from "../../types/common.js";
import type { Pagination, SortDir } from "../invoice-common/invoice-common.types.js";

// ─── Request bodies (shapes guaranteed by rbac.validation.ts) ──────────────────

export const USER_SORT_KEYS = [
  "userName",
  "email",
  "role",
  "workLocation",
  "createdAt",
  "lastLoginAt",
] as const;
export type UserSortKey = (typeof USER_SORT_KEYS)[number];

/** Admin › Access Control list. No app filter: tbl_app_user has no per-app assignment. */
export interface GetUsersBody {
  page: number;
  pageSize: number;
  globalSearch?: string;
  role?: AppRole;
  sort: { col: UserSortKey; dir: SortDir }[];
}

/** "Add New User" form: Role, Name, Email, optional Mobile Number (+ optional work location). */
export interface AddUserBody {
  roleCode: AppRole;
  userName: string;
  email: string;
  phoneNo?: string;
  workLocation?: string;
}

/** "Edit User" form. Only the fields sent are changed; at least one is required. */
export interface EditUserBody {
  /** The user's GUID (preferred) or col_user_id. */
  userId: Id;
  /** Lowercased by Joi. Can't be changed on your own account. */
  roleCode?: AppRole;
  userName?: string;
  /**
   * Lowercased by Joi. Must be the user's Entra ID sign-in email.
   * Can't be changed on your own account.
   */
  email?: string;
  /** Empty string clears it. */
  phoneNo?: string;
  /** Empty string clears it. */
  workLocation?: string;
}

/** Delete the selected users (hard delete). */
export interface DeleteUsersBody {
  /** Each one a GUID (preferred) or col_user_id. */
  userIds: Id[];
}

// ─── Model inputs and results ──────────────────────────────────────────────────

export interface AddUserInput extends AddUserBody {
  /** Email of the signed-in admin (req.user.email). */
  createdBy: string;
}

export interface EditUserInput extends EditUserBody {
  /** Email of the signed-in admin (req.user.email). Stamped as col_updated_by. */
  updatedBy: string;
  /** col_user_id of the signed-in admin (req.user.userId, set by authorize). */
  callerUserId: string;
}

/** One row of the Access Control list. */
export interface UserRow {
  /** col_user_id (BIGINT, as a string). */
  userId: string;
  userGuid: string;
  userName: string | null;
  email: string;
  phoneNo: string | null;
  workLocation: string | null;
  role: AppRole;
  lastLoginAt: Date | null;
  createdBy: string | null;
  createdAt: Date;
  updatedBy: string | null;
  updatedAt: Date | null;
}

export interface UserPage {
  users: UserRow[];
  pagination: Pagination;
}

export type AddUserError = "EMAIL_EXISTS" | "USER_NAME_EXISTS";
export type AddUserResult = { userId: string; userGuid: string } | ErrorResult<AddUserError>;

/**
 * Rules checked inside the write transaction, against rows locked for it (see lockUsersForChange):
 * - CALLER_NOT_ADMIN: the caller was demoted or deleted after `authorize` let the request in.
 * - LAST_SYSADMIN: the change would leave no sysadmin.
 */
export type AdminWriteError = "CALLER_NOT_ADMIN" | "LAST_SYSADMIN";

export type EditUserModelError =
  AdminWriteError | "USER_NOT_FOUND" | "EMAIL_EXISTS" | "USER_NAME_EXISTS";
export type EditUserModelResult = { userId: string } | ErrorResult<EditUserModelError>;

/** Self-service limits, checked before the database: an admin can't lock themselves out. */
export type EditUserError =
  EditUserModelError | "CANNOT_CHANGE_OWN_ROLE" | "CANNOT_CHANGE_OWN_EMAIL";
export type EditUserResult = EditUserModelResult | ErrorResult<EditUserError>;

export type DeleteUsersModelResult =
  { deletedUserIds: string[] } | ErrorResult<AdminWriteError | "USERS_NOT_FOUND">;

export type DeleteUsersError = AdminWriteError | "CANNOT_DELETE_SELF" | "USERS_NOT_FOUND";
export type DeleteUsersResult = { deletedUserIds: string[] } | ErrorResult<DeleteUsersError>;
