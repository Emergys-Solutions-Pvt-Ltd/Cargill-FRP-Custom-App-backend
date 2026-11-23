/**
 * ID & GUID resolver helpers for the RBAC module.
 * Map external non-guessable GUIDs to internal PostgreSQL surrogate BIGINT IDs.
 * Accept both UUID strings and numeric IDs for backwards compatibility.
 *
 * BIGINT values are returned by pg as strings.
 */
import type { ClientBase } from "pg";
import type { Id } from "../../types/common.js";

const resolveOne = async (
  client: ClientBase,
  sql: string,
  id: Id | null | undefined,
  column: string,
): Promise<string | null> => {
  if (!id) return null;
  const res = await client.query<Record<string, string>>(sql, [String(id)]);
  return res.rows[0]?.[column] ?? null;
};

const resolveMany = async (
  client: ClientBase,
  sql: string,
  ids: Id[] | null | undefined,
  column: string,
): Promise<string[]> => {
  if (!ids || ids.length === 0) return [];
  const res = await client.query<Record<string, string>>(sql, [ids.map(String)]);
  return res.rows.map((r) => r[column] as string);
};

/** Resolves a department identifier (UUID string or BIGINT) to internal department_id. */
export const resolveDepartmentId = (
  client: ClientBase,
  schema: string,
  id: Id | null | undefined,
) =>
  resolveOne(
    client,
    `SELECT department_id FROM ${schema}.department WHERE department_guid::text = $1 OR department_id::text = $1 LIMIT 1`,
    id,
    "department_id",
  );

/** Resolves a user identifier (UUID string or BIGINT) to internal user_id. */
export const resolveUserId = (client: ClientBase, schema: string, id: Id | null | undefined) =>
  resolveOne(
    client,
    `SELECT user_id FROM ${schema}.app_user WHERE user_guid::text = $1 OR user_id::text = $1 LIMIT 1`,
    id,
    "user_id",
  );

/** Resolves a group identifier (UUID string or BIGINT) to internal group_id. */
export const resolveGroupId = (client: ClientBase, schema: string, id: Id | null | undefined) =>
  resolveOne(
    client,
    `SELECT group_id FROM ${schema}.groups WHERE group_guid::text = $1 OR group_id::text = $1 LIMIT 1`,
    id,
    "group_id",
  );

/** Resolves an array of group identifiers to internal group_ids. */
export const resolveGroupIds = (client: ClientBase, schema: string, ids: Id[] = []) =>
  resolveMany(
    client,
    `SELECT group_id FROM ${schema}.groups WHERE group_guid::text = ANY($1::text[]) OR group_id::text = ANY($1::text[])`,
    ids,
    "group_id",
  );

/** Resolves a queue identifier (UUID string or BIGINT) to internal queue_id. */
export const resolveQueueId = (client: ClientBase, schema: string, id: Id | null | undefined) =>
  resolveOne(
    client,
    `SELECT queue_id FROM ${schema}.queue WHERE queue_guid::text = $1 OR queue_id::text = $1 LIMIT 1`,
    id,
    "queue_id",
  );

/** Resolves an array of queue identifiers to internal queue_ids. */
export const resolveQueueIds = (client: ClientBase, schema: string, ids: Id[] = []) =>
  resolveMany(
    client,
    `SELECT queue_id FROM ${schema}.queue WHERE queue_guid::text = ANY($1::text[]) OR queue_id::text = ANY($1::text[])`,
    ids,
    "queue_id",
  );

/** Resolves an array of user identifiers to internal user_ids. */
export const resolveUserIds = (client: ClientBase, schema: string, ids: Id[] = []) =>
  resolveMany(
    client,
    `SELECT user_id FROM ${schema}.app_user WHERE user_guid::text = ANY($1::text[]) OR user_id::text = ANY($1::text[])`,
    ids,
    "user_id",
  );
