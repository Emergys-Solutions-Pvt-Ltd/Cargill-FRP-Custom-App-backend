import type { AppRole } from "../../types/auth.js";
import type { ErrorResult } from "../../types/common.js";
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

/** "Edit User" form. Role and email can't be changed (estimate: "except user role"). */
export interface EditUserBody {
  userId: number;
  userName?: string;
  /** Empty string clears it. */
  phoneNo?: string;
  /** Empty string clears it. */
  workLocation?: string;
}

/** Delete the selected users (hard delete). */
export interface DeleteUsersBody {
  userIds: number[];
}

// ─── Model inputs and results ──────────────────────────────────────────────────

export interface AddUserInput extends AddUserBody {
  /** Email of the signed-in admin (req.user.email). */
  createdBy: string;
}

export interface EditUserInput extends EditUserBody {
  /** Email of the signed-in admin (req.user.email). */
  updatedBy: string;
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

export type EditUserError = "USER_NOT_FOUND" | "USER_NAME_EXISTS";
export type EditUserResult = { userId: string; email: string } | ErrorResult<EditUserError>;

/** What the model deleted; emails are used to drop the auth cache, not returned to the client. */
export interface DeletedUsers {
  deletedUserIds: string[];
  emails: string[];
}
export type DeleteUsersModelResult = DeletedUsers | ErrorResult<"USERS_NOT_FOUND">;

export type DeleteUsersError = "CANNOT_DELETE_SELF" | "USERS_NOT_FOUND";
export type DeleteUsersResult = { deletedUserIds: string[] } | ErrorResult<DeleteUsersError>;
