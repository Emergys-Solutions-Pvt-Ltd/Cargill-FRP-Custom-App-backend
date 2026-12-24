import getPool from "../../config/db.js";
import { appUserTable, REVOKED_TOKENS_COLUMN } from "../../config/tables.js";
import { PREFERRED_LANGUAGE_COLUMN } from "./auth.types.js";
import type { AppLanguage, UserProfileRow } from "./auth.types.js";

/**
 * Records a sign-in and returns the user's profile, or undefined if the email isn't an FRP user.
 * One statement: stamps col_last_login_at and returns the row it stamped.
 *
 * The language is read through `to_jsonb(u)`, which gives NULL instead of an error while the
 * column doesn't exist yet, so sign-in never depends on that schema change. Read it as a plain
 * column once every environment has it.
 */
export const recordLoginModel = async (email: string): Promise<UserProfileRow | undefined> => {
  const result = await getPool().query<UserProfileRow>(
    `UPDATE ${appUserTable()} AS u
     SET    col_last_login_at = CURRENT_TIMESTAMP
     WHERE  LOWER(u.col_email) = LOWER($1)
     RETURNING u.col_user_id::text   AS "userId",
               u.col_user_guid::text AS "userGuid",
               u.col_user_name       AS "userName",
               u.col_email           AS "email",
               LOWER(u.col_role)     AS "role",
               u.col_last_login_at   AS "lastLoginAt",
               to_jsonb(u) ->> '${PREFERRED_LANGUAGE_COLUMN}' AS "preferredLanguage"`,
    [email],
  );
  return result.rows[0];
};

/**
 * Refuses this token from now on, on every API instance (`authorize` reads the column on each
 * request). Tokens that have expired by themselves are dropped, so the column stays small.
 */
export const revokeTokenModel = async (
  userId: string,
  tokenId: string,
  expiresAt: number,
): Promise<void> => {
  await getPool().query(
    `UPDATE ${appUserTable()} AS u
     SET    ${REVOKED_TOKENS_COLUMN} = jsonb_build_object($2::text, $3::bigint) || COALESCE(
              (SELECT jsonb_object_agg(t.key, t.value)
               FROM   jsonb_each_text(u.${REVOKED_TOKENS_COLUMN}) AS t
               WHERE  t.value::bigint > EXTRACT(EPOCH FROM now())),
              '{}'::jsonb)
     WHERE  u.col_user_id = $1`,
    [userId, tokenId, expiresAt],
  );
};

/**
 * Saves the caller's language. Returns false if the user no longer exists (deleted after the
 * request was authorized). It's the user's own setting, so the Admin audit columns
 * (col_updated_by/at) aren't touched.
 */
export const updateLanguageModel = async (
  userId: string,
  language: AppLanguage,
): Promise<boolean> => {
  const result = await getPool().query(
    `UPDATE ${appUserTable()}
     SET    ${PREFERRED_LANGUAGE_COLUMN} = $2
     WHERE  col_user_id = $1`,
    [userId, language],
  );
  return result.rowCount === 1;
};
