import { clearUserCache } from "../../middlewares/authorize.middleware.js";
import { isErrorResult } from "../../types/common.js";
import { buildPagination } from "../invoice-common/invoice-common.sql.js";
import { addUserModel, deleteUsersModel, editUserModel, listUsersModel } from "./rbac.model.js";
import type {
  AddUserInput,
  AddUserResult,
  DeleteUsersResult,
  EditUserInput,
  EditUserResult,
  GetUsersBody,
  UserPage,
} from "./rbac.types.js";

/** Admin › Access Control list. */
export const getUsersService = async (body: GetUsersBody): Promise<UserPage> => {
  const { rows, total } = await listUsersModel(body);
  return { users: rows, pagination: buildPagination(total, body.page, body.pageSize) };
};

/** Creates a user (sysadmin or user). Admins can add other admins. */
export const addUserService = async (input: AddUserInput): Promise<AddUserResult> =>
  addUserModel(input);

/** Updates name / phone / work location, then drops the user's cached profile. */
export const editUserService = async (input: EditUserInput): Promise<EditUserResult> => {
  const result = await editUserModel(input);
  if (!isErrorResult(result)) clearUserCache(result.email);
  return result;
};

/**
 * Hard-deletes users. The caller can't delete themselves, which also guarantees at least one
 * admin always remains (the caller is one). Deleted users lose access at once on this instance and
 * within the authorize cache TTL elsewhere.
 */
export const deleteUsersService = async (
  userIds: readonly number[],
  callerUserId: string,
): Promise<DeleteUsersResult> => {
  if (userIds.some((id) => String(id) === callerUserId)) return { error: "CANNOT_DELETE_SELF" };

  const result = await deleteUsersModel(userIds);
  if (isErrorResult(result)) return result;

  for (const email of result.emails) clearUserCache(email);
  return { deletedUserIds: result.deletedUserIds };
};
