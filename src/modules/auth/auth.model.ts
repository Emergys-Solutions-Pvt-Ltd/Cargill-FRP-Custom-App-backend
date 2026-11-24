import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { UserProfileRow } from "./auth.types.js";

const userProfileColumns = (rbacSchema: string): string => `
    SELECT au.user_id as "userId", au.user_name as "userName", r.role_code as "roleCode", r.role_name as "roleName", d.department_id as "departmentId",d.department_code as "departmentCode", d.department_name as "departmentName"
    FROM ${rbacSchema}.app_user au
    JOIN ${rbacSchema}.role r ON r.role_id = au.role_id
    LEFT JOIN ${rbacSchema}.department d ON d.department_id = au.department_id`;

/**
 * Fetches a single active user by email (case-insensitive).
 * Returns undefined if not found or inactive.
 */
export const getUserByEmailModel = async (email: string): Promise<UserProfileRow | undefined> => {
  const { rbacSchema } = getConfig();
  const query = `${userProfileColumns(rbacSchema)}
    WHERE LOWER(au.email) = LOWER($1)
      AND au.is_active = TRUE
  `;

  const result = await getPool().query<UserProfileRow>(query, [email]);
  return result.rows[0];
};

export const getUserByEmailPasswordModel = async (
  email: string,
  password: string,
): Promise<UserProfileRow | undefined> => {
  const { rbacSchema } = getConfig();
  const query = `${userProfileColumns(rbacSchema)}
    WHERE au.email     = $1 AND au.password_hash = $2
      AND au.is_active = TRUE
  `;

  const result = await getPool().query<UserProfileRow>(query, [email, password]);
  return result.rows[0];
};

export const addLastLoginModel = async (
  email: string,
): Promise<Record<string, unknown> | undefined> => {
  const { rbacSchema } = getConfig();
  const query = `
    UPDATE ${rbacSchema}.app_user
    SET last_login_at = NOW()
    WHERE email = $1
    RETURNING *;
   `;

  const result = await getPool().query<Record<string, unknown>>(query, [email]);
  return result.rows[0];
};
