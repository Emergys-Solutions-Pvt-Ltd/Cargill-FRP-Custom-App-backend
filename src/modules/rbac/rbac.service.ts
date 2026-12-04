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

/**
 * Updates the fields sent (role, name, email, phone, work location).
 *
 * On their own account an admin can't change their role or email: the Admin panel needs
 * `sysadmin`, and sign-in matches the token's email, so either change would lock them out. Sending
 * their current values is fine (the form may post every field). The caller is a sysadmin here
 * (`authorize`), so `roleCode: "user"` is the only role change on their own account.
 *
 * A role or email change applies from the user's next request on every instance: `authorize`
 * reads tbl_app_user on each request. The model re-checks the caller and the last-sysadmin rule
 * under row locks.
 */
export const editUserService = async (input: EditUserInput): Promise<EditUserResult> => {
  if (String(input.userId) === input.callerUserId) {
    if (input.roleCode === "user") return { error: "CANNOT_CHANGE_OWN_ROLE" };
    if (input.email !== undefined && input.email !== input.updatedBy.toLowerCase()) {
      return { error: "CANNOT_CHANGE_OWN_EMAIL" };
    }
  }
  return editUserModel(input);
};

/**
 * Hard-deletes users, all or nothing. The caller can't delete themselves; the model re-checks the
 * caller under row locks and never leaves zero sysadmins. Deleted users are refused from their
 * next request on every instance (`authorize` reads tbl_app_user on each request).
 */
export const deleteUsersService = async (
  userIds: readonly number[],
  callerUserId: string,
): Promise<DeleteUsersResult> => {
  if (userIds.some((id) => String(id) === callerUserId)) return { error: "CANNOT_DELETE_SELF" };
  return deleteUsersModel(userIds, callerUserId);
};
