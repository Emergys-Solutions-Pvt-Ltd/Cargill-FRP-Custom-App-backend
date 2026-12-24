import { qualifiedTable } from "../utils/sql.js";
import { getConfig } from "./env.config.js";

/** Users of the FRP apps and the Admin panel (frp_ddl.sql). */
export const APP_USER_TABLE = "tbl_app_user";
/**
 * tbl_app_user column holding the user's signed-out tokens: { "<token id>": <expiry, Unix seconds> }
 * (db/init/05_revoked_tokens.sql).
 */
export const REVOKED_TOKENS_COLUMN = "col_revoked_tokens";
export const ATTACHMENT_TABLE = "tbl_attachment";
export const ATTACHMENT_LOG_TABLE = "tbl_attachment_view_logs";

/** `<GOLD_SCHEMA>.<table>`. */
export const goldTable = (table: string): string => qualifiedTable(getConfig().goldSchema, table);

/** `<RBAC_SCHEMA>.tbl_app_user` (RBAC_SCHEMA is `gold` for FRP). */
export const appUserTable = (): string => qualifiedTable(getConfig().rbacSchema, APP_USER_TABLE);
