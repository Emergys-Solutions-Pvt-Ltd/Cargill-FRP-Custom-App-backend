import getPool from "../../config/db.js";
import { getConfig } from "../../config/env.config.js";
import { clearRoleCache } from "../../middlewares/authorize.middleware.js";
import type { Id } from "../../types/common.js";
import { withTransaction } from "../../utils/transaction.js";
import { resolveGroupIds, resolveQueueIds } from "./rbac.guid.js";
import type {
  AddAdminInput,
  AddGroupInput,
  AddGroupResult,
  AddUserInput,
  AddUserResult,
  AssignGroupsToUserInput,
  AssignGroupsToUserResult,
  AssignQueuesToGroupInput,
  AssignQueuesToGroupResult,
  AssignQueuesToUserInput,
  AssignQueuesToUserResult,
  ChangeDepartmentAdminInput,
  ChangeDepartmentAdminResult,
  DepartmentFilterInput,
  DepartmentStatsRow,
  DepartmentSupervisorRow,
  EditGroupInput,
  EditGroupResult,
  EditUserInput,
  EditUserResult,
  GetQueuesInput,
  GroupDetailsRow,
  GroupIdsInput,
  GroupOverviewRow,
  QueueRow,
  RemoveGroupsFromUserInput,
  RemoveGroupsFromUserResult,
  RemoveQueuesFromGroupInput,
  RemoveQueuesFromGroupResult,
  RemoveQueuesFromUserInput,
  RemoveQueuesFromUserResult,
  ToggleUserStatusInput,
  ToggleUserStatusResult,
  UserDetails,
  UserGroupRow,
  UserGroupWithQueuesRow,
  UserIdInput,
  UserInfoRow,
  UserOverviewRow,
} from "./rbac.types.js";

/**
 * Fetches all departments with aggregated stats:
 *   - superUserCount : active users with role SUPERUSER in this dept
 *   - userCount      : active users with role USER in this dept
 *   - groupCount     : active groups belonging to this dept
 *
 * Schema name is from env — safe to interpolate (not user input).
 */
export const getDepartmentStatsModel = async (
  departmentId: Id | null = null,
): Promise<DepartmentStatsRow[]> => {
  const { rbacSchema } = getConfig();

  const query = `
    SELECT
      COALESCE(d.department_guid::text, d.department_id::text) AS "departmentId",
      d.department_code AS "departmentCode",
      d.department_name AS "departmentName",
      d.department_description AS "departmentDescription",

      -- Active SUPERUSERs in this department
      COUNT(DISTINCT CASE
        WHEN r.role_code = 'SUPERUSER' AND u.is_active = TRUE
        THEN u.user_id
      END) AS "superUserCount",

      -- Active USERs in this department
      COUNT(DISTINCT CASE
        WHEN r.role_code = 'USER' AND u.is_active = TRUE
        THEN u.user_id
      END) AS "userCount",

      -- Active groups belonging to this department
      COUNT(DISTINCT g.group_id) AS "groupCount"

    FROM ${rbacSchema}.department d
    LEFT JOIN ${rbacSchema}.app_user u ON u.department_id = d.department_id
    LEFT JOIN ${rbacSchema}.role     r ON r.role_id       = u.role_id
    LEFT JOIN ${rbacSchema}.groups   g
      ON  g.department_id = d.department_id
      AND g.is_active     = TRUE
    ${departmentId ? `WHERE (d.department_guid::text = $1 OR d.department_id::text = $1)` : ""}
    GROUP BY d.department_id, d.department_guid, d.department_code, d.department_name, d.department_description
    ORDER BY d.department_name
  `;

  const result = await getPool().query<DepartmentStatsRow>(
    query,
    departmentId ? [String(departmentId)] : [],
  );
  return result.rows;
};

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

    // 4. Assign groups for SUPERUSER (multiple) or USER (max 1)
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
 * Toggles is_active for a user. Clears the role cache on deactivation.
 * Returns undefined if user not found.
 */
export const toggleUserStatusModel = async ({
  userId,
  isActive,
  updatedBy,
}: ToggleUserStatusInput): Promise<ToggleUserStatusResult | undefined> => {
  const { rbacSchema } = getConfig();

  const result = await getPool().query<ToggleUserStatusResult>(
    `UPDATE ${rbacSchema}.app_user
     SET    is_active  = $2,
            updated_by = $3,
            updated_at = CURRENT_TIMESTAMP
     WHERE  user_id   = $1
     RETURNING user_id AS "userId", is_active AS "isActive",email`,
    [userId, isActive, updatedBy],
  );

  const row = result.rows[0];
  if (row && !isActive) {
    clearRoleCache(row.email);
  }

  return row;
};

/**
 * Changes department admin in a single transaction:
 *   1. Resolve DEPARTMENT_ADMIN + USER role IDs
 *   2. Promote newAdminId  → DEPARTMENT_ADMIN, reports_to = NULL
 *   3. Demote  oldAdminId  → USER,              reports_to = newAdminId
 *   4. Rewire all SUPERVISOR in dept who reported to oldAdmin → newAdminId
 */
export const changeDepartmentAdminModel = async ({
  oldAdminId,
  newAdminId,
  departmentId,
  updatedBy,
}: ChangeDepartmentAdminInput): Promise<ChangeDepartmentAdminResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<ChangeDepartmentAdminResult>(async (client) => {
    // 1. Resolve role IDs
    const roleResult = await client.query<{ role_id: string; role_code: string }>(
      `SELECT role_id, role_code
       FROM ${rbacSchema}.role
       WHERE role_code IN ('DEPARTMENT_ADMIN', 'USER')`,
    );
    const roleMap = Object.fromEntries(roleResult.rows.map((r) => [r.role_code, r.role_id]));
    const deptAdminRoleId = roleMap["DEPARTMENT_ADMIN"];
    const userRoleId = roleMap["USER"];

    // 2. Validate new admin exists in this dept
    const newAdminCheck = await client.query(
      `SELECT user_id FROM ${rbacSchema}.app_user
       WHERE user_id = $1 AND department_id = $2 LIMIT 1`,
      [newAdminId, departmentId],
    );
    if (!newAdminCheck.rows[0]) {
      return { error: "NEW_ADMIN_NOT_FOUND" };
    }

    // 3. Validate old admin exists in this dept
    if (oldAdminId) {
      const oldAdminCheck = await client.query(
        `SELECT user_id FROM ${rbacSchema}.app_user
         WHERE user_id = $1 AND department_id = $2 LIMIT 1`,
        [oldAdminId, departmentId],
      );
      if (!oldAdminCheck.rows[0]) {
        return { error: "OLD_ADMIN_NOT_FOUND" };
      }

      // 4. Demote old admin → USER, reports to new admin
      await client.query(
        `UPDATE ${rbacSchema}.app_user
         SET    role_id             = $1,
                reports_to_user_id  = $2,
                updated_by          = $3,
                updated_at          = CURRENT_TIMESTAMP
         WHERE  user_id             = $4`,
        [userRoleId, newAdminId, updatedBy, oldAdminId],
      );

      // 5. Rewire supervisors who reported to old admin → point to new admin
      await client.query(
        `UPDATE ${rbacSchema}.app_user
         SET    reports_to_user_id = $1,
                updated_by         = $2,
                updated_at         = CURRENT_TIMESTAMP
         WHERE  department_id      = $3
           AND  reports_to_user_id = $4`,
        [newAdminId, updatedBy, departmentId, oldAdminId],
      );
    }

    // 6. Promote new admin → DEPARTMENT_ADMIN, reports_to = NULL
    await client.query(
      `UPDATE ${rbacSchema}.app_user
       SET    role_id             = $1,
              reports_to_user_id  = NULL,
              updated_by          = $2,
              updated_at          = CURRENT_TIMESTAMP
       WHERE  user_id             = $3`,
      [deptAdminRoleId, updatedBy, newAdminId],
    );

    return { newAdminId, oldAdminId };
  });
};

/**
 * Fetches active queues assigned to a group or, when no group is supplied,
 * all queues in a department.
 *
 * If groupId and userId are provided:
 * - If userId is a USER: returns only the queues from that group that are assigned to the user.
 * - Otherwise (SUPERUSER/ADMIN): returns all queues in that group.
 */
export const getQueuesModel = async ({
  groupId,
  departmentId,
  userId,
}: GetQueuesInput): Promise<QueueRow[]> => {
  const pool = getPool();
  const { rbacSchema } = getConfig();

  if (groupId) {
    const groupIds = Array.isArray(groupId) ? groupId : [groupId];

    if (userId) {
      // Check the user's role
      const userRes = await pool.query<{ role_code: string }>(
        `SELECT r.role_code
         FROM ${rbacSchema}.app_user u
         JOIN ${rbacSchema}.role r ON r.role_id = u.role_id
         WHERE u.user_id = $1`,
        [userId],
      );
      const roleCode = userRes.rows[0]?.role_code;

      if (roleCode === "USER") {
        // Return only queues assigned to this USER within the group
        const result = await pool.query<QueueRow>(
          `SELECT DISTINCT COALESCE(q.queue_guid::text, q.queue_id::text) AS "queueId",
                           q.queue_name AS "queueName"
           FROM   ${rbacSchema}.group_queue gq
           JOIN   ${rbacSchema}.groups g ON g.group_id = gq.group_id AND g.is_active = TRUE
           JOIN   ${rbacSchema}.queue q ON q.queue_id = gq.queue_id
           JOIN   ${rbacSchema}.user_queue qu ON qu.queue_id = gq.queue_id AND qu.user_id = $2
           WHERE  gq.group_id = ANY($1::bigint[]) AND q.is_sensitive <> TRUE
           ORDER  BY q.queue_name`,
          [groupIds, userId],
        );
        return result.rows;
      }
    }

    // Default: return all queues in the group (for SUPERUSER, ADMIN, or no userId)
    const result = await pool.query<QueueRow>(
      `SELECT DISTINCT COALESCE(q.queue_guid::text, q.queue_id::text) AS "queueId",
                       q.queue_name AS "queueName"
       FROM   ${rbacSchema}.group_queue gq
       JOIN   ${rbacSchema}.groups g
              ON g.group_id = gq.group_id
             AND g.is_active = TRUE
       JOIN   ${rbacSchema}.queue q
              ON q.queue_id = gq.queue_id
       WHERE  gq.group_id = ANY($1::bigint[]) AND q.is_sensitive <> TRUE
       ORDER  BY q.queue_name`,
      [groupIds],
    );

    return result.rows;
  }

  const result = await pool.query<QueueRow>(
    `SELECT queue_id   AS "queueId",
            queue_name AS "queueName"
     FROM   ${rbacSchema}.queue
     WHERE  (department_id IN (SELECT department_id FROM ${rbacSchema}.department WHERE department_guid::text = $1 OR department_id::text = $1)) AND is_sensitive <> TRUE
     ORDER  BY queue_name`,
    [departmentId],
  );

  return result.rows;
};

/**
 * Deletes a single user_queue assignment row.
 * Returns true if row deleted, false if not found.
 */
export const removeUserQueueModel = async ({
  userId,
  queueId,
}: {
  userId: Id;
  queueId: Id;
}): Promise<boolean> => {
  const { rbacSchema } = getConfig();

  const result = await getPool().query(
    `DELETE FROM ${rbacSchema}.user_queue
     WHERE user_id  = $1
       AND queue_id = $2`,
    [userId, queueId],
  );

  return (result.rowCount ?? 0) > 0;
};

/**
 * Fetches users for the overview table.
 *
 * groupsAssigned:
 *   SUPERUSER & USER → count of groups directly assigned to this user
 *
 * queuesAssigned:
 *   SUPERUSER → count of distinct queues via their directly assigned groups
 *   USER      → count of queues directly assigned in user_queue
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
        --   SUPERUSER & USER → direct groups on this user
        --   SysAdmin → 0
        CASE
          WHEN r.role_code IN ('SUPERUSER', 'USER') THEN (
            SELECT COUNT(DISTINCT ug.group_id)
            FROM ${rbacSchema}.user_group ug
            WHERE ug.user_id = u.user_id
          )
          ELSE 0
        END AS "groupsAssigned",

        -- queuesAssigned:
        --   SUPERUSER → distinct queues via their directly assigned groups
        --   USER      → queues directly assigned in user_queue
        --   SysAdmin → 0
        CASE
          WHEN r.role_code = 'SUPERUSER' THEN (
            SELECT COUNT(DISTINCT gq.queue_id)
            FROM ${rbacSchema}.user_group ug
            JOIN ${rbacSchema}.group_queue gq ON gq.group_id = ug.group_id
            WHERE ug.user_id = u.user_id
          )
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
 * Fetches all active departments with their supervisors.
 * Returns flat rows: one row per supervisor (or one NULL-supervisor row per dept if none).
 */
export const getDepartmentSupervisorsModel = async (): Promise<DepartmentSupervisorRow[]> => {
  const { rbacSchema } = getConfig();

  const query = `
    SELECT
      COALESCE(d.department_guid::text, d.department_id::text) AS "departmentId",
      d.department_name AS "departmentName",
      COALESCE(sup.user_guid::text, sup.user_id::text) AS "supervisorId",
      sup.user_name     AS "supervisorName"

    FROM   ${rbacSchema}.department d

    -- Subquery isolates SUPERVISOR users only — LEFT JOIN ensures dept always shows
    LEFT   JOIN (
      SELECT au.user_id, au.user_name, au.department_id
      FROM   ${rbacSchema}.app_user au
      JOIN   ${rbacSchema}.role r
             ON  r.role_id   = au.role_id
             AND r.role_code = 'SUPERVISOR'
      WHERE  au.is_active = TRUE
    ) sup ON sup.department_id = d.department_id

    WHERE  d.is_active = TRUE

    ORDER  BY d.department_name, sup.user_name
  `;

  const result = await getPool().query<DepartmentSupervisorRow>(query);
  return result.rows;
};

/**
 * Fetches groups for the Groups overview table.
 *
 * usersAssigned = superusers via user_group UNION normal users via user_queue → group_queue.
 */
export const getGroupsModel = async ({
  departmentId,
}: DepartmentFilterInput): Promise<GroupOverviewRow[]> => {
  const { rbacSchema } = getConfig();

  const query = `
    WITH base AS (
      SELECT
        COALESCE(g.group_guid::text, g.group_id::text) AS "groupId",
        g.group_name              AS "groupName",
        g.group_description       AS "groupDescription",
        COALESCE(d.department_guid::text, d.department_id::text) AS "departmentId",
        d.department_name         AS "departmentName",

        -- Count of queues assigned to this group (group_queue)
        COUNT(DISTINCT gq.queue_id) AS "queuesAssigned",

        -- Combined user count:
        --   Superusers directly assigned this group (user_group)
        --   + Normal users who have at least one queue from this group (user_queue → group_queue)
        (
          SELECT COUNT(DISTINCT combined.user_id)
          FROM (
            -- Superusers assigned to this group
            SELECT ug.user_id
            FROM ${rbacSchema}.user_group ug
            WHERE ug.group_id = g.group_id

            UNION

            -- Normal users who have a queue belonging to this group
            SELECT qu.user_id
            FROM ${rbacSchema}.user_queue qu
            JOIN ${rbacSchema}.group_queue gq2 ON gq2.queue_id = qu.queue_id
            WHERE gq2.group_id = g.group_id
          ) combined
        ) AS "usersAssigned"

      FROM ${rbacSchema}.groups g
      JOIN ${rbacSchema}.department d ON d.department_id = g.department_id
      LEFT JOIN ${rbacSchema}.group_queue gq ON gq.group_id = g.group_id
      WHERE g.is_active = TRUE
      ${departmentId ? "AND (d.department_guid::text = $1 OR d.department_id::text = $1)" : ""}
      GROUP BY
        g.group_id, g.group_name, g.group_description, g.department_id, d.department_name
    )
    SELECT
      b.*,
      COUNT(*) OVER() AS "totalCount"
    FROM base b
    ORDER BY b."departmentName", b."groupName"
  `;

  const params: Id[] = departmentId ? [departmentId] : [];

  const result = await getPool().query<GroupOverviewRow>(query, params);
  return result.rows;
};

/**
 * Creates a new group and optionally assigns queues via group_queue.
 * Validates group name uniqueness, department existence, and queue-department match.
 */
export const addGroupModel = async ({
  groupName,
  groupDescription,
  departmentId,
  assignedQueueIds = [],
  createdBy,
}: AddGroupInput): Promise<AddGroupResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<AddGroupResult>(async (client) => {
    const nameCheck = await client.query(
      `SELECT group_id
       FROM ${rbacSchema}.groups
       WHERE LOWER(TRIM(group_name)) = LOWER(TRIM($1))
       LIMIT 1`,
      [groupName],
    );
    if (nameCheck.rows.length > 0) {
      return { error: "GROUP_NAME_EXISTS" };
    }

    const deptCheck = await client.query(
      `SELECT department_id
       FROM ${rbacSchema}.department
       WHERE department_id = $1 LIMIT 1`,
      [departmentId],
    );
    if (!deptCheck.rows[0]) {
      return { error: "INVALID_DEPARTMENT" };
    }

    if (assignedQueueIds.length > 0) {
      const queueCheck = await client.query(
        `SELECT queue_id
         FROM ${rbacSchema}.queue
         WHERE queue_id = ANY($1::bigint[])
           AND department_id = $2 AND is_sensitive <> TRUE `,
        [assignedQueueIds, departmentId],
      );
      if (queueCheck.rows.length !== assignedQueueIds.length) {
        return { error: "INVALID_QUEUES" };
      }
    }

    const insertResult = await client.query<{ group_id: string }>(
      `INSERT INTO ${rbacSchema}.groups
         (group_name, group_description, department_id, is_active, created_by, created_at)
       VALUES ($1, $2, $3, TRUE, $4, CURRENT_TIMESTAMP)
       RETURNING group_id`,
      [groupName.trim(), groupDescription?.trim() ?? null, departmentId, createdBy],
    );
    const groupId = insertResult.rows[0]!.group_id;

    if (assignedQueueIds.length > 0) {
      const queuesJson = JSON.stringify(assignedQueueIds.map((id) => ({ queue_id: id })));

      await client.query(
        `INSERT INTO ${rbacSchema}.group_queue (group_id, queue_id, created_by, created_at)
         SELECT $1, q.queue_id, $2, CURRENT_TIMESTAMP
         FROM jsonb_to_recordset($3::jsonb) AS q(queue_id BIGINT)
         ON CONFLICT (group_id, queue_id) DO NOTHING`,
        [groupId, createdBy, queuesJson],
      );
    }

    return { groupId };
  });
};

/**
 * Assigns queues to an existing group via group_queue.
 * Validates group existence and queue-department match.
 */
export const assignQueuesToGroupModel = async ({
  groupId,
  queueIds,
  createdBy,
}: AssignQueuesToGroupInput): Promise<AssignQueuesToGroupResult> => {
  const pool = getPool();
  const { rbacSchema } = getConfig();

  const groupResult = await pool.query<{ group_id: string; department_id: string }>(
    `SELECT group_id, department_id
     FROM ${rbacSchema}.groups
     WHERE group_id = $1 AND is_active = TRUE
     LIMIT 1`,
    [groupId],
  );
  const group = groupResult.rows[0];
  if (!group) {
    return { error: "GROUP_NOT_FOUND" };
  }

  const queueCheck = await pool.query(
    `SELECT queue_id
     FROM ${rbacSchema}.queue
     WHERE queue_id = ANY($1::bigint[])
       AND department_id = $2 AND is_sensitive <> TRUE `,
    [queueIds, group.department_id],
  );
  if (queueCheck.rows.length !== queueIds.length) {
    return { error: "INVALID_QUEUES" };
  }

  const queuesJson = JSON.stringify(queueIds.map((id) => ({ queue_id: id })));

  const result = await pool.query(
    `INSERT INTO ${rbacSchema}.group_queue (group_id, queue_id, created_by, created_at)
     SELECT $1, q.queue_id, $2, CURRENT_TIMESTAMP
     FROM jsonb_to_recordset($3::jsonb) AS q(queue_id BIGINT)
     ON CONFLICT (group_id, queue_id) DO NOTHING`,
    [groupId, createdBy, queuesJson],
  );

  return { inserted: result.rowCount };
};

/**
 * Adds group assignments for a user through user_group.
 * Validates that all groups are active and belong to the user's department.
 * A USER may hold at most one group — an existing one is replaced (and its queues dropped).
 */
export const assignGroupsToUserModel = async ({
  userId,
  groupIds,
  assignedBy,
}: AssignGroupsToUserInput): Promise<AssignGroupsToUserResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<AssignGroupsToUserResult>(async (client) => {
    // 1. Fetch user — must exist and be active
    const userResult = await client.query<{
      user_id: string;
      department_id: string | null;
      role_code: string;
    }>(
      `SELECT u.user_id, u.department_id, r.role_code
       FROM ${rbacSchema}.app_user u
       JOIN ${rbacSchema}.role r ON r.role_id = u.role_id
       WHERE u.user_id = $1
         AND u.is_active = TRUE
       LIMIT 1`,
      [userId],
    );
    const user = userResult.rows[0];
    if (!user) {
      return { error: "USER_NOT_FOUND" };
    }

    // 1b. Validate role limits
    if (user.role_code === "USER") {
      const currentCountRes = await client.query<{ count: string }>(
        `SELECT COUNT(*) FROM ${rbacSchema}.user_group WHERE user_id = $1`,
        [userId],
      );
      const currentCount = parseInt(currentCountRes.rows[0]?.count ?? "0", 10);

      // A USER can only have 1 group — reject a multi-group request outright.
      if (groupIds.length > 1) {
        return { error: "TOO_MANY_GROUPS_FOR_USER" };
      }

      // Drop existing group (and its queues) so the new one replaces it
      if (currentCount > 0) {
        const existingRes = await client.query<{ group_id: string }>(
          `SELECT group_id FROM ${rbacSchema}.user_group WHERE user_id = $1`,
          [userId],
        );
        const existingGroupIds = existingRes.rows.map((r) => r.group_id);

        const queueRes = await client.query<{ queue_id: string }>(
          `SELECT DISTINCT gq.queue_id FROM ${rbacSchema}.group_queue gq WHERE gq.group_id = ANY($1::bigint[])`,
          [existingGroupIds],
        );
        const queueIds = queueRes.rows.map((r) => r.queue_id);

        await client.query(`DELETE FROM ${rbacSchema}.user_group WHERE user_id = $1`, [userId]);

        if (queueIds.length > 0) {
          await client.query(
            `DELETE FROM ${rbacSchema}.user_queue WHERE user_id = $1 AND queue_id = ANY($2::bigint[])`,
            [userId, queueIds],
          );
        }
      }
    }

    // 2. Validate groups belong to same department and are active
    const groupsResult = await client.query(
      `SELECT group_id
       FROM ${rbacSchema}.groups
       WHERE group_id = ANY($1::bigint[])
         AND department_id = $2
         AND is_active = TRUE`,
      [groupIds, user.department_id],
    );
    if (groupsResult.rows.length !== groupIds.length) {
      return { error: "INVALID_GROUPS" };
    }

    // 3. Insert — skip duplicates
    const result = await client.query(
      `INSERT INTO ${rbacSchema}.user_group (user_id, group_id, assigned_by, assigned_at)
       SELECT $1, selected.group_id, $2, CURRENT_TIMESTAMP
       FROM unnest($3::bigint[]) AS selected(group_id)
       ON CONFLICT (user_id, group_id) DO NOTHING`,
      [user.user_id, assignedBy, groupIds],
    );

    return { inserted: result.rowCount };
  });
};

/**
 * Removes group assignments for a user, and cascades removal of those groups'
 * queues from the user's user_queue rows.
 */
export const removeGroupsFromUserModel = async ({
  userId,
  groupIds,
}: RemoveGroupsFromUserInput): Promise<RemoveGroupsFromUserResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<RemoveGroupsFromUserResult>(async (client) => {
    // 1. Validate user exists
    const userResult = await client.query(
      `SELECT user_id FROM ${rbacSchema}.app_user WHERE user_id = $1 AND is_active = TRUE LIMIT 1`,
      [userId],
    );
    if (!userResult.rows[0]) {
      return { error: "USER_NOT_FOUND" };
    }

    // 2. Find queue_ids in the removed groups — needed for cascade
    const queueRes = await client.query<{ queue_id: string }>(
      `SELECT DISTINCT gq.queue_id
       FROM ${rbacSchema}.group_queue gq
       WHERE gq.group_id = ANY($1::bigint[])`,
      [groupIds],
    );
    const queueIds = queueRes.rows.map((r) => r.queue_id);

    // 3. Delete from user_group
    const result = await client.query(
      `DELETE FROM ${rbacSchema}.user_group
       WHERE user_id = $1
         AND group_id = ANY($2::bigint[])`,
      [userId, groupIds],
    );

    // 4. Cascade: remove those queues from user_queue for THIS user
    if (queueIds.length > 0) {
      await client.query(
        `DELETE FROM ${rbacSchema}.user_queue qu
         WHERE qu.user_id = $1
           AND qu.queue_id = ANY($2::bigint[])`,
        [userId, queueIds],
      );
    }

    return { deleted: result.rowCount };
  });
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
 * Fetches details for one or more groups.
 * Returns flat rows: one row per (group, queue) pair; service reshapes into nested form.
 * totalAssignedUsers = direct user_group assignments ONLY (no inheritance).
 */
export const getGroupDetailsModel = async ({
  groupIds,
}: GroupIdsInput): Promise<GroupDetailsRow[]> => {
  const { rbacSchema } = getConfig();

  const result = await getPool().query<GroupDetailsRow>(
    `SELECT
       g.group_id                              AS "groupId",
       g.group_name                            AS "groupName",
       g.group_description                     AS "groupDescription",

       -- Direct assignments only — no inheritance
       COUNT(DISTINCT ug.user_id)              AS "totalAssignedUsers",

       q.queue_id                              AS "queueId",
       q.queue_name                            AS "queueName"

     FROM   ${rbacSchema}.groups g

     -- Direct user assignments (no role-based inheritance here)
     LEFT JOIN ${rbacSchema}.user_group  ug ON ug.group_id  = g.group_id

     -- Queues in this group
     LEFT JOIN ${rbacSchema}.group_queue gq ON gq.group_id  = g.group_id
     LEFT JOIN ${rbacSchema}.queue       q  ON q.queue_id   = gq.queue_id

     WHERE  g.group_id  = ANY($1::bigint[])
       AND  g.is_active = TRUE AND q.is_sensitive <> TRUE

     GROUP BY
       g.group_id,
       g.group_name,
       g.group_description,
       q.queue_id,
       q.queue_name

     ORDER BY g.group_name, q.queue_name`,
    [groupIds],
  );

  return result.rows;
};

/**
 * Hard-deletes queue assignments from a group, and cascades the removal
 * to any user who had those queues directly assigned.
 */
export const removeQueuesFromGroupModel = async ({
  groupId,
  queueIds,
}: RemoveQueuesFromGroupInput): Promise<RemoveQueuesFromGroupResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<RemoveQueuesFromGroupResult>(async (client) => {
    // 1. Validate group exists
    const groupCheck = await client.query(
      `SELECT group_id FROM ${rbacSchema}.groups WHERE group_id = $1 AND is_active = TRUE LIMIT 1`,
      [groupId],
    );
    if (!groupCheck.rows[0]) {
      return { error: "GROUP_NOT_FOUND" };
    }

    // 2. Delete from group_queue
    const result = await client.query(
      `DELETE FROM ${rbacSchema}.group_queue
       WHERE  group_id  = $1
         AND  queue_id  = ANY($2::bigint[])`,
      [groupId, queueIds],
    );

    // 3. Cascade: remove same queues from user_queue for any user who had them directly assigned
    await client.query(
      `DELETE FROM ${rbacSchema}.user_queue
       WHERE queue_id = ANY($1::bigint[])`,
      [queueIds],
    );

    return { deleted: result.rowCount };
  });
};

/**
 * Partially updates a group record (groupName, groupDescription).
 */
export const editGroupModel = async ({
  groupId,
  groupName,
  groupDescription,
  updatedBy,
}: EditGroupInput): Promise<EditGroupResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<EditGroupResult>(async (client) => {
    // 1. Verify group exists
    const groupCheck = await client.query(
      `SELECT group_id FROM ${rbacSchema}.groups WHERE group_id = $1 AND is_active = TRUE LIMIT 1`,
      [groupId],
    );
    if (!groupCheck.rows[0]) {
      return { error: "GROUP_NOT_FOUND" };
    }

    // 2. Validate group name uniqueness if groupName is provided
    if (groupName !== undefined) {
      const nameCheck = await client.query(
        `SELECT group_id FROM ${rbacSchema}.groups WHERE group_name = $1 AND group_id != $2 LIMIT 1`,
        [groupName.trim(), groupId],
      );
      if (nameCheck.rows[0]) {
        return { error: "GROUP_NAME_EXISTS" };
      }
    }

    // 3. Build dynamic SET clause
    const setClauses: string[] = [];
    const params: unknown[] = [];
    let idx = 1;

    if (groupName !== undefined) {
      setClauses.push(`group_name = $${idx++}`);
      params.push(groupName.trim());
    }
    if (groupDescription !== undefined) {
      setClauses.push(`group_description = $${idx++}`);
      params.push(groupDescription);
    }

    if (setClauses.length === 0) {
      return { error: "NO_CHANGES" };
    }

    // Audit fields
    setClauses.push(`updated_by = $${idx++}`);
    params.push(updatedBy);
    setClauses.push(`updated_at = CURRENT_TIMESTAMP`);

    // 4. Execute update
    params.push(groupId);
    const result = await client.query<{ groupId: string }>(
      `UPDATE ${rbacSchema}.groups
       SET    ${setClauses.join(", ")}
       WHERE  group_id = $${idx}
       RETURNING group_id AS "groupId"`,
      params,
    );

    return { groupId: result.rows[0]!.groupId };
  });
};

/**
 * Fetches profile of a single user plus their directly assigned groups with queue counts.
 * USER      → queuesCount = queues of the group actually assigned to the user.
 * otherwise → queuesCount = all queues in the group.
 */
export const getUserDetailsModel = async (userId: Id): Promise<UserDetails | null> => {
  const pool = getPool();
  const { rbacSchema } = getConfig();

  // 1. User Info
  const userQuery = `
    SELECT
      u.user_id AS "userId", u.user_name AS "userName", u.email, u.phone_no AS "phoneNo",
      u.work_location AS "workLocation", u.created_at AS "createdAt", u.is_active AS "isActive",
      r.role_code AS "roleCode", r.role_name AS "roleName",
      d.department_id AS "departmentId",
      d.department_name AS "departmentName"
    FROM ${rbacSchema}.app_user u
    JOIN ${rbacSchema}.role r ON r.role_id = u.role_id
    JOIN ${rbacSchema}.department d ON d.department_id = u.department_id
    WHERE u.user_id = $1
  `;
  const userRes = await pool.query<UserInfoRow>(userQuery, [userId]);
  const userInfo = userRes.rows[0];
  if (!userInfo) return null;

  // 2. Direct groups
  const groupsQuery =
    userInfo.roleCode === "USER"
      ? `
      SELECT
        g.group_id AS "groupId",
        g.group_name AS "groupName",
        COUNT(DISTINCT qu.queue_id) AS "queuesCount"
      FROM ${rbacSchema}.user_group ug
      JOIN ${rbacSchema}.groups g ON g.group_id = ug.group_id
      LEFT JOIN ${rbacSchema}.group_queue gq ON gq.group_id = g.group_id
      LEFT JOIN ${rbacSchema}.user_queue qu
        ON qu.queue_id = gq.queue_id
       AND qu.user_id = ug.user_id
      WHERE ug.user_id = $1
        AND g.is_active = TRUE
      GROUP BY g.group_id, g.group_name
      ORDER BY g.group_name
    `
      : `
      SELECT
        g.group_id AS "groupId",
        g.group_name AS "groupName",
        COUNT(DISTINCT gq.queue_id) AS "queuesCount"
      FROM ${rbacSchema}.user_group ug
      JOIN ${rbacSchema}.groups g ON g.group_id = ug.group_id
      LEFT JOIN ${rbacSchema}.group_queue gq ON gq.group_id = g.group_id
      WHERE ug.user_id = $1
        AND g.is_active = TRUE
      GROUP BY g.group_id, g.group_name
      ORDER BY g.group_name
    `;

  const groupsRes = await pool.query<UserGroupWithQueuesRow>(groupsQuery, [userId]);
  const inheritedGroups = groupsRes.rows.map((g) => ({ ...g, queuesCount: Number(g.queuesCount) }));

  return { userInfo, inheritedGroups };
};

/**
 * Assigns specific queues directly to a USER from the pool of queues
 * accessible via their own groups.
 */
export const assignQueuesToUserModel = async ({
  userId,
  queueIds,
  assignedBy,
}: AssignQueuesToUserInput): Promise<AssignQueuesToUserResult> => {
  const { rbacSchema } = getConfig();

  return withTransaction<AssignQueuesToUserResult>(async (client) => {
    // 1. Fetch user — must be active USER
    const userResult = await client.query<{ user_id: string; role_code: string }>(
      `SELECT u.user_id, r.role_code
       FROM ${rbacSchema}.app_user u
       JOIN ${rbacSchema}.role r ON r.role_id = u.role_id
       WHERE u.user_id = $1 AND u.is_active = TRUE
       LIMIT 1`,
      [userId],
    );
    const user = userResult.rows[0];
    if (!user) {
      return { error: "USER_NOT_FOUND" };
    }
    if (user.role_code !== "USER") {
      return { error: "NOT_REGULAR_USER" };
    }

    // 2. Validate all queueIds belong to the USER's own group pool
    const validQueues = await client.query(
      `SELECT DISTINCT gq.queue_id
       FROM ${rbacSchema}.user_group ug
       JOIN ${rbacSchema}.group_queue gq ON gq.group_id = ug.group_id
       WHERE ug.user_id = $1
         AND gq.queue_id = ANY($2::bigint[])`,
      [userId, queueIds],
    );
    if (validQueues.rows.length !== queueIds.length) {
      return { error: "INVALID_QUEUES_FOR_USER" };
    }

    // 3. Insert — skip duplicates
    const result = await client.query(
      `INSERT INTO ${rbacSchema}.user_queue (user_id, queue_id, assigned_by, assigned_at)
       SELECT $1, selected.queue_id, $2, CURRENT_TIMESTAMP
       FROM unnest($3::bigint[]) AS selected(queue_id)
       ON CONFLICT (user_id, queue_id) DO NOTHING`,
      [userId, assignedBy, queueIds],
    );

    return { inserted: result.rowCount };
  });
};

/** Removes direct queue assignments from a USER (user_queue). */
export const removeQueuesFromUserModel = async ({
  userId,
  queueIds,
}: RemoveQueuesFromUserInput): Promise<RemoveQueuesFromUserResult> => {
  const pool = getPool();
  const { rbacSchema } = getConfig();

  const userResult = await pool.query(
    `SELECT user_id FROM ${rbacSchema}.app_user WHERE user_id = $1 AND is_active = TRUE LIMIT 1`,
    [userId],
  );
  if (!userResult.rows[0]) return { error: "USER_NOT_FOUND" };

  const result = await pool.query(
    `DELETE FROM ${rbacSchema}.user_queue
     WHERE user_id  = $1
       AND queue_id = ANY($2::bigint[])`,
    [userId, queueIds],
  );

  return { deleted: result.rowCount };
};

/** Fetch all active groups assigned to a specific user. */
export const getUserGroupsModel = async ({ userId }: UserIdInput): Promise<UserGroupRow[]> => {
  const { rbacSchema } = getConfig();

  const query = `
    SELECT
      g.group_id AS "groupId",
      g.group_name AS "groupName"
    FROM ${rbacSchema}.user_group ug
    JOIN ${rbacSchema}.groups g ON g.group_id = ug.group_id
    WHERE ug.user_id = $1 AND g.is_active = TRUE
    ORDER BY g.group_name ASC
  `;

  const result = await getPool().query<UserGroupRow>(query, [userId]);
  return result.rows;
};

/**
 * Returns the queue NAMES a user is allowed to access.
 * If payloadQueues is non-empty, it is returned as-is (no DB check).
 * Otherwise, based on role:
 *  - SUPERUSER: all non-sensitive queues in their assigned groups.
 *  - USER:      only non-sensitive queues directly assigned to them.
 *  - other:     [].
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
  if (roleCode === "SUPERUSER") {
    queuesQuery = `
      SELECT DISTINCT q.queue_name
      FROM ${rbacSchema}.user_group ug
      JOIN ${rbacSchema}.group_queue gq ON gq.group_id = ug.group_id
      JOIN ${rbacSchema}.queue q ON q.queue_id = gq.queue_id
      WHERE ug.user_id = $1 AND q.is_sensitive = FALSE
    `;
  } else if (roleCode === "USER") {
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
