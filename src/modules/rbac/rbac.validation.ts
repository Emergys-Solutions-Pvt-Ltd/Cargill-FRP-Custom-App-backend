import Joi from "joi";
import type {
  AddGroupBody,
  AddUserBody,
  AssignDeptToUsersBody,
  DepartmentFilterBody,
  EditGroupBody,
  EditUserBody,
  GetDepartmentUsersBody,
  GetDepartmentsBody,
  GetGroupDetailsBody,
  GetOtherDeptUsersBody,
  GetQueuesBody,
  GroupQueuesBody,
  RemoveDeptsFromUserBody,
  ToggleUserStatusBody,
  UserGroupsBody,
  UserIdBody,
  UserQueuesBody,
} from "./rbac.types.js";

const positiveInt = () => Joi.number().integer().positive();
const positiveIntArray = () => Joi.array().items(positiveInt());

export const getDepartmentsSchema = Joi.object<GetDepartmentsBody>({
  departmentId: positiveInt().optional(),
});

export const getDepartmentUsersSchema = Joi.object<GetDepartmentUsersBody>({
  userId: positiveInt().optional(),
  departmentId: positiveInt().optional(),
});

export const addUserSchema = Joi.object<AddUserBody>({
  roleCode: Joi.string().valid("SYSADMIN", "USER").required(),
  userName: Joi.string().trim().required(),
  email: Joi.string().email().required(),
  phoneNo: Joi.string().trim().optional().allow(""),
  // User can belong to multiple departments
  departmentIds: positiveIntArray().min(1).optional(),
  // Accepted for all roles in body.
  // SUPERUSER → inserted into user_group (multiple).
  // USER      → inserted into user_group (max 1).
  assignedGroupIds: positiveIntArray().optional(),
  // USER only — assigned queues from their department pool.
  assignedQueueIds: positiveIntArray().optional(),
});

export const toggleUserStatusSchema = Joi.object<ToggleUserStatusBody>({
  userId: positiveInt().required(),
  isActive: Joi.boolean().required(),
  updatedBy: Joi.number().optional(),
});

export const getQueuesSchema = Joi.object<GetQueuesBody>({
  groupId: positiveIntArray().single().optional(),
  departmentId: positiveIntArray().single().optional(),
  userId: positiveInt().optional(),
})
  .or("groupId", "departmentId")
  .messages({
    "object.missing": "Either groupId or departmentId is required",
  });

export const getUsersSchema = Joi.object<DepartmentFilterBody>({
  departmentId: positiveInt().optional(),
});

export const getGroupsSchema = Joi.object<DepartmentFilterBody>({
  departmentId: positiveInt().optional(),
});

export const addGroupSchema = Joi.object<AddGroupBody>({
  groupName: Joi.string().trim().required(),
  groupDescription: Joi.string().trim().optional().allow(""),
  departmentId: positiveInt().required(),
  assignedQueueIds: positiveIntArray().optional(),
});

export const addQueuesToGroupSchema = Joi.object<GroupQueuesBody>({
  groupId: positiveInt().required(),
  queueIds: positiveIntArray().min(1).required(),
});

export const assignGroupsToUserSchema = Joi.object<UserGroupsBody>({
  userId: positiveInt().required(),
  groupIds: positiveIntArray().required(),
});

export const editUserSchema = Joi.object<EditUserBody>({
  userId: positiveInt().required(),
  userName: Joi.string().trim().optional(),
  roleCode: Joi.string().valid("SYSADMIN", "USER").optional(),
  phoneNo: Joi.string().trim().optional().allow(""),
  workLocation: Joi.string().trim().optional().allow(""),
})
  .min(2) // userId counts as 1 — at least one field to edit is required
  .messages({
    "object.min": "At least one field to update must be provided",
  });

export const getGroupDetailsSchema = Joi.object<GetGroupDetailsBody>({
  groupIds: positiveIntArray().min(1).required(),
});

export const removeQueuesFromGroupSchema = Joi.object<GroupQueuesBody>({
  groupId: positiveInt().required(),
  queueIds: positiveIntArray().min(1).required(),
});

export const editGroupSchema = Joi.object<EditGroupBody>({
  groupId: positiveInt().required(),
  groupName: Joi.string().trim().optional(),
  groupDescription: Joi.string().trim().optional().allow(""),
})
  .min(2)
  .messages({
    "object.min": "At least one field (groupName or groupDescription) to update must be provided",
  });

export const getUserDetailsSchema = Joi.object<UserIdBody>({
  userId: positiveInt().required(),
});

export const removeGroupsFromUserSchema = Joi.object<UserGroupsBody>({
  userId: positiveInt().required(),
  groupIds: positiveIntArray().min(1).required(),
});

export const assignQueuesToUserSchema = Joi.object<UserQueuesBody>({
  userId: positiveInt().required(),
  queueIds: positiveIntArray().min(1).required(),
});

export const removeQueuesFromUserSchema = Joi.object<UserQueuesBody>({
  userId: positiveInt().required(),
  queueIds: positiveIntArray().min(1).required(),
});

export const getUserGroupsSchema = Joi.object<UserIdBody>({
  userId: positiveInt().required(),
});

export const assignDeptToUsersSchema = Joi.object<AssignDeptToUsersBody>({
  userIds: positiveIntArray().min(1).required(),
  departmentId: positiveInt().required(),
  queueIds: positiveIntArray().optional(),
});

export const removeDeptsFromUserSchema = Joi.object<RemoveDeptsFromUserBody>({
  userId: positiveInt().required(),
  deptIds: positiveIntArray().min(1).required(),
});

export const getOtherDeptUsersSchema = Joi.object<GetOtherDeptUsersBody>({
  departmentId: positiveInt().required(),
});
