import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import { withTransaction } from "../../utils/transaction.js";
import type {
  AddUserInput,
  AddUserResult,
  DepartmentFilterInput,
  EditUserInput,
  EditUserResult,
  UserOverviewRow,
} from "./rbac.types.js";

/** Unique indexes on app_user (case-insensitive ones are on LOWER(column)). */
const EMAIL_UNIQUE = new Set(["uq_app_user_email", "uq_app_user_email_ci"]);
const USER_NAME_UNIQUE = "uq_app_user_user_name_ci";

/** Name of the violated unique constraint for a pg unique_violation (23505), else undefined. */
const uniqueViolation = (err: unknown): string | undefined => {
  const e = err as { code?: string; constraint?: string };
  return e.code === "23505" ? e.constraint : undefined;
};

/**
 * Inserts a user into app_user. user_guid and created_at come from column defaults.
 * Email and user_name are unique case-insensitively, enforced by the DB indexes above.
 */
export const addUserModel = async ({
  role,
  userName,
  email,
  phoneNo,
  createdBy,
}: AddUserInput): Promise<AddUserResult> => {
  const { rbacSchema } = getConfig();

  try {
    const result = await getPool().query<{ userGuid: string }>(
      `INSERT INTO ${rbacSchema}.app_user (user_name, email, phone_no, role, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING user_guid AS "userGuid"`,
      [userName, email, phoneNo, role, createdBy],
    );
    return result.rows[0]!;
  } catch (err) {
    const constraint = uniqueViolation(err);
    if (constraint && EMAIL_UNIQUE.has(constraint)) return { error: "EMAIL_EXISTS" };
    if (constraint === USER_NAME_UNIQUE) return { error: "USER_NAME_EXISTS" };
    throw err;
  }
};

/**
 * Fetches users for the overview table.
 *
 * groupsAssigned:
 *   USER → count of groups directly assigned to this user
 *
 * queuesAssigned:
 *   USER → count of queues directly assigned in user_queue
 */
export const getUsersOverviewModel = async ({
  departmentId,
}: DepartmentFilterInput): Promise<UserOverviewRow[]> => {
  const { rbacSchema } = getConfig();

  const query = `
    WITH base AS (
      SELECT
        COALESCE(u.user_guid::text, u.user_id::text) AS "userId",
        u.user_name          AS "userName",
        u.email,
        u.phone_no           AS "phoneNo",
        u.work_location      AS "workLocation",
        r.role_code          AS "roleCode",
        r.role_name          AS "roleName",
        COALESCE(d.department_guid::text, d.department_id::text) AS "departmentId",
        d.department_name    AS "departmentName",
        u.is_active          AS "isActive",
        u.last_login_at      AS "lastLogin",

        -- groupsAssigned:
        --   USER     → direct groups on this user
        --   SysAdmin → 0
        CASE
          WHEN r.role_code = 'USER' THEN (
            SELECT COUNT(DISTINCT ug.group_id)
            FROM ${rbacSchema}.user_group ug
            WHERE ug.user_id = u.user_id
          )
          ELSE 0
        END AS "groupsAssigned",

        -- queuesAssigned:
        --   USER     → queues directly assigned in user_queue
        --   SysAdmin → 0
        CASE
          WHEN r.role_code = 'USER' THEN (
            SELECT COUNT(DISTINCT qu.queue_id)
            FROM ${rbacSchema}.user_queue qu
            WHERE qu.user_id = u.user_id
          )
          ELSE 0
        END AS "queuesAssigned"

      FROM ${rbacSchema}.app_user u

      JOIN ${rbacSchema}.role r
        ON r.role_id = u.role_id

      LEFT JOIN ${rbacSchema}.department d
        ON d.department_id = u.department_id

      ${departmentId ? `WHERE (d.department_guid::text = $1 OR d.department_id::text = $1)` : ""}
    )

    SELECT
      b.*,

      -- Total records before pagination
      COUNT(*) OVER() AS "totalCount"

    FROM base b

    ORDER BY
      b."departmentName",
      b."roleCode",
      b."userName"
  `;

  const params: string[] = departmentId ? [String(departmentId)] : [];

  const result = await getPool().query<UserOverviewRow>(query, params);
  return result.rows;
};

/**
 * Partially updates a user record. Only fields present (not undefined) are updated.
 *
 * Currently applied: userName, workLocation.
 * roleCode is validated (INVALID_ROLE) but not written; phoneNo is accepted but not written —
 * both updates are intentionally disabled, matching the JS implementation.
 * NOT editable: email, departmentId.
 */
export const editUserModel = async ({
  userId,
  userName,
  roleCode,
  workLocation,
  updatedBy,
}: EditUserInput): Promise<EditUserResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<EditUserResult>(async (client) => {
    // 1. Verify user exists
    const userCheck = await client.query(
      `SELECT user_id FROM ${rbacSchema}.app_user WHERE user_id = $1 LIMIT 1`,
      [userId],
    );
    if (!userCheck.rows[0]) {
      return { error: "USER_NOT_FOUND" };
    }

    // 2. Validate roleCode if provided (role_id update itself is disabled — see JSDoc)
    if (roleCode !== undefined) {
      const roleResult = await client.query(
        `SELECT role_id FROM ${rbacSchema}.role WHERE LOWER(role_code) = LOWER($1) LIMIT 1`,
        [roleCode],
      );
      if (!roleResult.rows[0]) {
        return { error: "INVALID_ROLE" };
      }
    }

    // 3. Build dynamic SET clause — only include fields that were actually sent
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (userName !== undefined) {
      setClauses.push(`user_name = $${idx++}`);
      params.push(userName.trim());
    }
    if (workLocation !== undefined) {
      setClauses.push(`work_location = $${idx++}`);
      params.push(workLocation);
    }

    if (setClauses.length === 0) {
      return { error: "NO_CHANGES" };
    }

    // Always stamp audit fields
    setClauses.push(`updated_by = $${idx++}`);
    params.push(updatedBy);
    setClauses.push(`updated_at = CURRENT_TIMESTAMP`);

    // 4. Execute update (user_name is unique, case-insensitive)
    params.push(userId);
    try {
      const result = await client.query<{ userId: string }>(
        `UPDATE ${rbacSchema}.app_user
         SET    ${setClauses.join(", ")}
         WHERE  user_id = $${idx}
         RETURNING user_id AS "userId"`,
        params,
      );
      return { userId: result.rows[0]!.userId };
    } catch (err) {
      // Returning an error result makes withTransaction roll back the aborted transaction.
      if (uniqueViolation(err) === USER_NAME_UNIQUE) return { error: "USER_NAME_EXISTS" };
      throw err;
    }
  });
};
