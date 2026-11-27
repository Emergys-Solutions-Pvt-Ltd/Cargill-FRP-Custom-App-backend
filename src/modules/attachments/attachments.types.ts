import type { AppRole } from "../../types/auth.js";
import type { Disposition, FileLink } from "../../utils/storage/index.js";
import type { Pagination } from "../invoice-common/invoice-common.types.js";

/** POST /attachments/get-link */
export interface FileLinkBody {
  attachmentId: string;
  /** `inline` to preview, `attachment` to download (recorded in the download history). */
  disposition: Disposition;
}

/** POST /attachments/get-download-history */
export interface DownloadHistoryBody {
  attachmentId: string;
  page: number;
  pageSize: number;
}

/** An attachment whose parent is a live invoice of Rosario GO, Freight Processing or LATAM. */
export interface FrpAttachment {
  attachmentId: string;
  fileName: string | null;
  /** tbl_attachment.col_s3relativepath — never sent to the client. */
  storageKey: string | null;
  parentId: string;
}

/** Who is downloading, from req.user (set by authorize). */
export interface Downloader {
  userId: string;
  userName: string;
}

export interface AttachmentLink extends FileLink {
  attachmentId: string;
  disposition: Disposition;
}

export interface DownloadHistoryRow {
  /** tbl_app_user.col_user_id at the time of download. */
  userId: string;
  userName: string;
  /** The user's current role; null if the user has since been deleted. */
  role: AppRole | null;
  downloadedAt: Date;
}

export interface DownloadHistory {
  attachmentId: string;
  fileName: string | null;
  history: DownloadHistoryRow[];
  pagination: Pagination;
}

export type FileLinkError = "ATTACHMENT_NOT_FOUND" | "FILE_NOT_FOUND";
