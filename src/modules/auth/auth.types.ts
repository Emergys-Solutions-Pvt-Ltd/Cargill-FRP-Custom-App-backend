/** Row returned by the user-profile queries in auth.model. */
export interface UserProfileRow {
  userId: string;
  userName: string;
  roleCode: string;
  roleName: string;
  departmentId: string | null;
  departmentCode: string | null;
  departmentName: string | null;
}

/** Profile returned to the client by POST /auth/verify-access. */
export interface UserProfile extends UserProfileRow {
  appType: string;
}
