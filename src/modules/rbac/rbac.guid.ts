/**
 * ID & GUID resolver helpers for the RBAC module.
 * Map external non-guessable GUIDs to internal PostgreSQL surrogate BIGINT IDs.
 * Accept both UUID strings and numeric IDs for backwards compatibility.
 *
 * BIGINT values are returned by pg as strings.
 */
import type { ClientBase } from "pg";
import type { Id } from "../../types/common.js";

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

/** Resolves an array of group identifiers to internal group_ids. */
export const resolveGroupIds = (client: ClientBase, schema: string, ids: Id[] = []) =>
  resolveMany(
    client,
    `SELECT group_id FROM ${schema}.groups WHERE group_guid::text = ANY($1::text[]) OR group_id::text = ANY($1::text[])`,
    ids,
    "group_id",
  );

/** Resolves an array of queue identifiers to internal queue_ids. */
export const resolveQueueIds = (client: ClientBase, schema: string, ids: Id[] = []) =>
  resolveMany(
    client,
    `SELECT queue_id FROM ${schema}.queue WHERE queue_guid::text = ANY($1::text[]) OR queue_id::text = ANY($1::text[])`,
    ids,
    "queue_id",
  );
