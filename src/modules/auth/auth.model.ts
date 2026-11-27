import getPool from "../../config/db.js";
import { appUserTable } from "../../config/tables.js";
import type { UserProfileRow } from "./auth.types.js";

/**
 * Records a sign-in and returns the user's profile, or undefined if the email isn't an FRP user.
 * One statement: stamps col_last_login_at and returns the row it stamped.
 */
export const recordLoginModel = async (email: string): Promise<UserProfileRow | undefined> => {
  const result = await getPool().query<UserProfileRow>(
    `UPDATE ${appUserTable()}
     SET    col_last_login_at = CURRENT_TIMESTAMP
     WHERE  LOWER(col_email) = LOWER($1)
     RETURNING col_user_id::text   AS "userId",
               col_user_guid::text AS "userGuid",
               col_user_name       AS "userName",
               col_email           AS "email",
               LOWER(col_role)     AS "role",
               col_last_login_at   AS "lastLoginAt"`,
    [email],
  );
  return result.rows[0];
};
