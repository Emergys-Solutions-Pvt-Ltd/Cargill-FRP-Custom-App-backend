import getPool from "../../config/db.js";
import {
  ATTACHMENT_LOG_TABLE,
  ATTACHMENT_TABLE,
  appUserTable,
  goldTable,
} from "../../config/tables.js";
import { FP_APP } from "../fp/fp.fields.js";
import { LFP_APP } from "../lfp/lfp.fields.js";
import { RSO_APP } from "../rso/rso.fields.js";
import type { Downloader, DownloadHistoryRow, FrpAttachment } from "./attachments.types.js";

/** Invoice tables whose attachments FRP users may open. */
const INVOICE_TABLES = [RSO_APP, FP_APP, LFP_APP].map((app) => app.tables.invoice);

/**
 * `a.col_parentid` is a live invoice of one of the three apps. tbl_attachment is shared with other
 * archives, so without this a user could open any attachment by guessing its id.
 */
const parentIsFrpInvoice = (): string =>
  INVOICE_TABLES.map(
    (table) =>
      `EXISTS (SELECT 1 FROM ${goldTable(table)} i
               WHERE i.col_id = a.col_parentid AND i.col_isdeleted IS NOT TRUE)`,
  ).join("\n        OR ");

/** The attachment, if it isn't deleted and belongs to an FRP invoice. (tbl_attachment has no PK.) */
export const findFrpAttachment = async (
  attachmentId: string,
): Promise<FrpAttachment | undefined> => {
  const result = await getPool().query<FrpAttachment>(
    `SELECT a.col_id             AS "attachmentId",
            a.col_name           AS "fileName",
            a.col_s3relativepath AS "storageKey",
            a.col_parentid       AS "parentId"
     FROM   ${goldTable(ATTACHMENT_TABLE)} a
     WHERE  a.col_id = $1
       AND  a.col_isdeleted IS NOT TRUE
       AND  (${parentIsFrpInvoice()})
     ORDER BY a.col_lastmodifieddate DESC NULLS LAST
     LIMIT 1`,
    [attachmentId],
  );
  return result.rows[0];
};

/**
 * Records one download in a single statement: bumps the attachment's counter and timestamp, then
 * inserts the history row. Returns the download time, or undefined if the attachment is gone.
 * col_download_timestamp is TIMESTAMP (no zone), stored as UTC like every other timestamp.
 */
export const recordDownload = async (
  attachmentId: string,
  { userId, userName }: Downloader,
): Promise<Date | undefined> => {
  const result = await getPool().query<{ downloadedAt: Date }>(
    `WITH bumped AS (
       UPDATE ${goldTable(ATTACHMENT_TABLE)}
       SET    col_download_count     = col_download_count + 1,
              col_download_timestamp = now() AT TIME ZONE 'UTC'
       WHERE  col_id = $1
         AND  col_isdeleted IS NOT TRUE
       RETURNING col_id
     )
     INSERT INTO ${goldTable(ATTACHMENT_LOG_TABLE)} (col_attachment_id, col_user_id, col_user_name)
     SELECT col_id, $2, LEFT($3, 100) FROM bumped LIMIT 1
     RETURNING col_viewed_at AS "downloadedAt"`,
    [attachmentId, userId, userName],
  );
  return result.rows[0]?.downloadedAt;
};

/** One page of an attachment's download history, newest first. */
export const queryDownloadHistory = async (
  attachmentId: string,
  pageSize: number,
  offset: number,
): Promise<DownloadHistoryRow[]> => {
  const result = await getPool().query<DownloadHistoryRow>(
    `SELECT l.col_user_id     AS "userId",
            l.col_user_name   AS "userName",
            LOWER(u.col_role) AS "role",
            l.col_viewed_at   AS "downloadedAt"
     FROM   ${goldTable(ATTACHMENT_LOG_TABLE)} l
     LEFT JOIN ${appUserTable()} u ON u.col_user_id::text = l.col_user_id
     WHERE  l.col_attachment_id = $1
     ORDER BY l.col_viewed_at DESC, l.col_id DESC
     LIMIT $2 OFFSET $3`,
    [attachmentId, pageSize, offset],
  );
  return result.rows;
};

export const countDownloads = async (attachmentId: string): Promise<number> => {
  const result = await getPool().query<{ total: string }>(
    `SELECT COUNT(*) AS "total"
     FROM   ${goldTable(ATTACHMENT_LOG_TABLE)}
     WHERE  col_attachment_id = $1`,
    [attachmentId],
  );
  return Number.parseInt(result.rows[0]?.total ?? "0", 10);
};
