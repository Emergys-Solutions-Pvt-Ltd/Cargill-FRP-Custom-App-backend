import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import type { Id } from "../../types/common.js";
import { withTransaction } from "../../utils/transaction.js";
import { resolveGroupIds, resolveQueueIds } from "./rbac.guid.js";
import type {
  AddAdminInput,
  AddUserInput,
  AddUserResult,
  DepartmentFilterInput,
  EditUserInput,
  EditUserResult,
  UserOverviewRow,
} from "./rbac.types.js";

export const addUserModel = async ({
  roleCode,
  userName,
  email,
  phoneNo,
  departmentId,
  assignedGroupIds = [],
  assignedQueueIds = [],
  createdBy,
}: AddUserInput): Promise<AddUserResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<AddUserResult>(async (client) => {
    // 1. Email uniqueness check
    const emailCheck = await client.query(
      `SELECT user_id FROM ${rbacSchema}.app_user WHERE LOWER(email) = LOWER($1) LIMIT 1`,
      [email],
    );
    if (emailCheck.rows.length > 0) {
      return { error: "EMAIL_EXISTS" };
    }

    // Resolve foreign key GUIDs to internal IDs
    const resolvedGroupIds =
      assignedGroupIds.length > 0
        ? await resolveGroupIds(client, rbacSchema, assignedGroupIds)
        : [];
    const resolvedQueueIds =
      assignedQueueIds.length > 0
        ? await resolveQueueIds(client, rbacSchema, assignedQueueIds)
        : [];

    // 2. Resolve role_id from roleCode
    const roleResult = await client.query<{ role_id: string }>(
      `SELECT role_id FROM ${rbacSchema}.role WHERE LOWER(role_code) = LOWER($1) LIMIT 1`,
      [roleCode],
    );
    const role = roleResult.rows[0];
    if (!role) {
      return { error: "INVALID_ROLE" };
    }

    const insertResult = await client.query<{ user_id: string }>(
      `INSERT INTO ${rbacSchema}.app_user
         (user_name, email, phone_no, role_id, department_id, is_active, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, TRUE, $6, CURRENT_TIMESTAMP)
       RETURNING user_id`,
      [userName, email, phoneNo ?? null, role.role_id, departmentId, createdBy],
    );
    const userId = insertResult.rows[0]!.user_id;

    if (roleCode === "USER" && assignedGroupIds.length > 1) {
      return { error: "TOO_MANY_GROUPS_FOR_USER" };
    }

    // 4. Assign group for USER (max 1)
    if (assignedGroupIds.length > 0) {
      const groupsJson = JSON.stringify(resolvedGroupIds.map((id) => ({ group_id: id })));
      await client.query(
        `INSERT INTO ${rbacSchema}.user_group (user_id, group_id, assigned_by, assigned_at)
         SELECT $1, g.group_id, $2, CURRENT_TIMESTAMP
         FROM jsonb_to_recordset($3::jsonb) AS g(group_id BIGINT)
         ON CONFLICT (user_id, group_id) DO NOTHING`,
        [userId, createdBy, groupsJson],
      );
    }

    // 5. USER: assign queues if provided — must belong to their assigned group
    if (roleCode.toLowerCase() === "user" && assignedQueueIds.length > 0) {
      const validQueues = await client.query(
        `SELECT DISTINCT gq.queue_id
         FROM ${rbacSchema}.user_group ug
         JOIN ${rbacSchema}.group_queue gq ON gq.group_id = ug.group_id
         WHERE ug.user_id = $1
           AND gq.queue_id = ANY($2::bigint[])`,
        [userId, resolvedQueueIds],
      );
      if (validQueues.rows.length !== resolvedQueueIds.length) {
        return { error: "INVALID_QUEUES_FOR_USER" };
      }

      const queuesJson = JSON.stringify(resolvedQueueIds.map((id) => ({ queue_id: id })));
      await client.query(
        `INSERT INTO ${rbacSchema}.user_queue (user_id, queue_id, assigned_by, assigned_at)
         SELECT $1, q.queue_id, $2, CURRENT_TIMESTAMP
         FROM jsonb_to_recordset($3::jsonb) AS q(queue_id BIGINT)
         ON CONFLICT (user_id, queue_id) DO NOTHING`,
        [userId, createdBy, queuesJson],
      );
    }

    return { userId };
  });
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

    // 4. Execute update
    params.push(userId);
    const result = await client.query<{ userId: string }>(
      `UPDATE ${rbacSchema}.app_user
       SET    ${setClauses.join(", ")}
       WHERE  user_id = $${idx}
       RETURNING user_id AS "userId"`,
      params,
    );

    return { userId: result.rows[0]!.userId };
  });
};

/**
 * Returns the queue NAMES a user is allowed to access.
 * If payloadQueues is non-empty, it is returned as-is (no DB check).
 * Otherwise, based on role:
 *  - USER:  only non-sensitive queues directly assigned to them.
 *  - other: [].
 * Users flagged is_sensitive additionally get every sensitive queue.
 */
export const getAllowedQueuesModel = async (
  userId: Id,
  roleCode: string,
  payloadQueues: string[] = [],
): Promise<string[]> => {
  if (payloadQueues.length > 0) {
    return payloadQueues;
  }

  const pool = getPool();
  const { rbacSchema } = getConfig();

  // 1. Check if user is confidential
  const userResult = await pool.query<{ is_sensitive: boolean | null }>(
    `SELECT is_sensitive FROM ${rbacSchema}.app_user WHERE user_id = $1 LIMIT 1`,
    [userId],
  );

  const user = userResult.rows[0];
  if (!user) return [];

  const isConfidentialUser = user.is_sensitive === true;

  // 2. Fetch normal (non-confidential) queues based on role
  let queuesQuery: string;
  if (roleCode === "USER") {
    queuesQuery = `
      SELECT DISTINCT q.queue_name
      FROM ${rbacSchema}.user_queue uq
      JOIN ${rbacSchema}.queue q ON q.queue_id = uq.queue_id
      WHERE uq.user_id = $1 AND q.is_sensitive = FALSE
    `;
  } else {
    return []; // Other roles don't have direct queue assignments this way
  }

  const result = await pool.query<{ queue_name: string }>(queuesQuery, [userId]);
  let allowedQueues = result.rows.map((row) => row.queue_name);

  // 3. Add confidential queues if user is allowed
  if (isConfidentialUser) {
    const confResult = await pool.query<{ queue_name: string }>(
      `SELECT queue_name FROM ${rbacSchema}.queue WHERE is_sensitive = TRUE`,
    );
    const confQueues = confResult.rows.map((row) => row.queue_name);
    allowedQueues = [...new Set([...allowedQueues, ...confQueues])];
  }

  // Empty → controller short-circuits and avoids the ticket query.
  return allowedQueues;
};

/** Creates a SysAdmin user (app_user only — no group/queue assignments). */
export const addAdminModel = async ({
  roleCode,
  userName,
  email,
  phoneNo,
  createdBy,
  departmentId,
}: AddAdminInput): Promise<AddUserResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<AddUserResult>(async (client) => {
    // 1. Check whether the email already exists
    const emailCheck = await client.query(
      `SELECT user_id
FROM ${rbacSchema}.app_user
WHERE LOWER(email) = LOWER($1)
LIMIT 1`,
      [email],
    );

    if (emailCheck.rows.length > 0) {
      return { error: "EMAIL_EXISTS" };
    }

    // 2. Resolve role_id case-insensitively
    const roleResult = await client.query<{ role_id: string }>(
      `SELECT role_id
FROM ${rbacSchema}.role
WHERE LOWER(role_code) = LOWER($1)
LIMIT 1`,
      [roleCode],
    );

    const role = roleResult.rows[0];
    if (!role) {
      return { error: "INVALID_ROLE" };
    }

    // 3. Insert admin into app_user only
    const insertResult = await client.query<{ user_id: string }>(
      `INSERT INTO ${rbacSchema}.app_user
(
user_name,
email,
phone_no,
role_id,
department_id,
is_active,
created_by,
created_at
)
VALUES ($1, $2, $3, $4, $5, TRUE, $6, CURRENT_TIMESTAMP)
RETURNING user_id`,
      [userName, email, phoneNo ?? null, role.role_id, departmentId, createdBy],
    );

    return { userId: insertResult.rows[0]!.user_id };
  });
};
