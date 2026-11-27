import getPool from "../../config/db.js";
import { appUserTable } from "../../config/tables.js";
import { prefixTsQuery } from "../../utils/sql.js";
import { withTransaction } from "../../utils/transaction.js";
import type {
  AddUserInput,
  AddUserResult,
  DeleteUsersModelResult,
  EditUserInput,
  EditUserResult,
  GetUsersBody,
  UserRow,
  UserSortKey,
} from "./rbac.types.js";

/** Case-insensitive unique indexes on tbl_app_user (frp_ddl.sql). */
const EMAIL_UNIQUE = "gold_uq_app_user_email_ci";
const USER_NAME_UNIQUE = "gold_uq_app_user_user_name_ci";

/** Name of the violated unique constraint/index for a pg unique_violation (23505), else undefined. */
const uniqueViolation = (err: unknown): string | undefined => {
  const e = err as { code?: string; constraint?: string };
  return e.code === "23505" ? e.constraint : undefined;
};

const USER_COLUMNS = `
      col_user_id::text   AS "userId",
      col_user_guid::text AS "userGuid",
      col_user_name       AS "userName",
      col_email           AS "email",
      col_phone_no        AS "phoneNo",
      col_work_location   AS "workLocation",
      LOWER(col_role)     AS "role",
      col_last_login_at   AS "lastLoginAt",
      col_created_by      AS "createdBy",
      col_created_at      AS "createdAt",
      col_updated_by      AS "updatedBy",
      col_updated_at      AS "updatedAt"`;

/** Sort key → SQL expression. Text sorts ignore case. */
const SORT_EXPRESSIONS: ReadonlyMap<UserSortKey, string> = new Map([
  ["userName", "LOWER(col_user_name)"],
  ["email", "LOWER(col_email)"],
  ["role", "LOWER(col_role)"],
  ["workLocation", "LOWER(col_work_location)"],
  ["createdAt", "col_created_at"],
  ["lastLoginAt", "col_last_login_at"],
]);

/**
 * Search uses col_app_user_search_vector (GIN-indexed, defined by the data team): name, email,
 * phone and role. Each search word must match the start of a word, e.g. "gui pal" finds
 * Guido Paladino. Input with no letters or digits doesn't filter.
 */
const usersWhere = ({ globalSearch, role }: GetUsersBody): { sql: string; params: unknown[] } => {
  const conditions = ["TRUE"];
  const params: unknown[] = [];
  const tsQuery = globalSearch ? prefixTsQuery(globalSearch) : undefined;
  if (tsQuery) {
    params.push(tsQuery);
    conditions.push(`col_app_user_search_vector @@ to_tsquery('simple', $${params.length})`);
  }
  if (role) {
    params.push(role);
    conditions.push(`LOWER(col_role) = $${params.length}`);
  }
  return { sql: `WHERE ${conditions.join(" AND ")}`, params };
};

const usersOrderBy = (sort: GetUsersBody["sort"]): string => {
  const items = sort.length > 0 ? sort : [{ col: "createdAt" as const, dir: "desc" as const }];
  const parts = items.map(({ col, dir }) => {
    const expression = SORT_EXPRESSIONS.get(col);
    if (!expression) throw new Error(`Unknown user sort key: ${col}`);
    return `${expression} ${dir === "desc" ? "DESC" : "ASC"} NULLS LAST`;
  });
  return `ORDER BY ${[...parts, "col_user_id ASC"].join(", ")}`;
};

/** One page of users plus the total, with search, role filter and sort applied. */
export const listUsersModel = async (
  body: GetUsersBody,
): Promise<{ rows: UserRow[]; total: number }> => {
  const { page, pageSize, sort } = body;
  const where = usersWhere(body);
  const n = where.params.length;
  const pool = getPool();

  const [rows, count] = await Promise.all([
    pool.query<UserRow>(
      `SELECT ${USER_COLUMNS}
       FROM ${appUserTable()}
       ${where.sql}
       ${usersOrderBy(sort)}
       LIMIT $${n + 1} OFFSET $${n + 2}`,
      [...where.params, pageSize, (page - 1) * pageSize],
    ),
    pool.query<{ total: string }>(
      `SELECT COUNT(*) AS "total" FROM ${appUserTable()} ${where.sql}`,
      where.params,
    ),
  ]);

  return { rows: rows.rows, total: Number.parseInt(count.rows[0]?.total ?? "0", 10) };
};

/**
 * Inserts a user. col_user_guid and col_created_at come from column defaults.
 * Email and user name are unique case-insensitively, enforced by the DB indexes above.
 */
export const addUserModel = async ({
  roleCode,
  userName,
  email,
  phoneNo,
  workLocation,
  createdBy,
}: AddUserInput): Promise<AddUserResult> => {
  try {
    const result = await getPool().query<{ userId: string; userGuid: string }>(
      `INSERT INTO ${appUserTable()}
         (col_user_name, col_email, col_phone_no, col_work_location, col_role, col_created_by)
       VALUES ($1, $2, NULLIF($3, ''), NULLIF($4, ''), $5, $6)
       RETURNING col_user_id::text AS "userId", col_user_guid::text AS "userGuid"`,
      [userName, email, phoneNo ?? "", workLocation ?? "", roleCode, createdBy],
    );
    return result.rows[0]!;
  } catch (err) {
    const constraint = uniqueViolation(err);
    if (constraint === EMAIL_UNIQUE) return { error: "EMAIL_EXISTS" };
    if (constraint === USER_NAME_UNIQUE) return { error: "USER_NAME_EXISTS" };
    throw err;
  }
};

/**
 * Updates the fields that were sent (name, phone, work location); an empty phone or location
 * clears it. Role and email are never changed here. Stamps col_updated_by / col_updated_at.
 */
export const editUserModel = async ({
  userId,
  userName,
  phoneNo,
  workLocation,
  updatedBy,
}: EditUserInput): Promise<EditUserResult> => {
  const setClauses: string[] = [];
  const params: unknown[] = [];
  const set = (column: string, value: unknown, emptyToNull = false): void => {
    params.push(value);
    setClauses.push(
      emptyToNull ? `${column} = NULLIF($${params.length}, '')` : `${column} = $${params.length}`,
    );
  };

  if (userName !== undefined) set("col_user_name", userName);
  if (phoneNo !== undefined) set("col_phone_no", phoneNo, true);
  if (workLocation !== undefined) set("col_work_location", workLocation, true);
  set("col_updated_by", updatedBy);
  setClauses.push("col_updated_at = CURRENT_TIMESTAMP");
  params.push(userId);

  try {
    const result = await getPool().query<{ userId: string; email: string }>(
      `UPDATE ${appUserTable()}
       SET    ${setClauses.join(", ")}
       WHERE  col_user_id = $${params.length}
       RETURNING col_user_id::text AS "userId", col_email AS "email"`,
      params,
    );
    return result.rows[0] ?? { error: "USER_NOT_FOUND" };
  } catch (err) {
    if (uniqueViolation(err) === USER_NAME_UNIQUE) return { error: "USER_NAME_EXISTS" };
    throw err;
  }
};

/**
 * Hard-deletes the given users in one transaction. If any id doesn't exist, nothing is deleted
 * (the list the admin acted on is stale) and USERS_NOT_FOUND is returned.
 */
export const deleteUsersModel = async (
  userIds: readonly number[],
): Promise<DeleteUsersModelResult> =>
  withTransaction<DeleteUsersModelResult>(async (client) => {
    const result = await client.query<{ userId: string; email: string }>(
      `DELETE FROM ${appUserTable()}
       WHERE  col_user_id = ANY($1::bigint[])
       RETURNING col_user_id::text AS "userId", col_email AS "email"`,
      [userIds],
    );
    if (result.rows.length !== userIds.length) return { error: "USERS_NOT_FOUND" };
    return {
      deletedUserIds: result.rows.map((row) => row.userId),
      emails: result.rows.map((row) => row.email),
    };
  });
