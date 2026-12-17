import type { StorageDriver } from "../../config/env.config.js";

/** `inline` opens in the browser (preview); `attachment` downloads. */
export type Disposition = "inline" | "attachment";

export interface FileLinkRequest {
  /** Storage key: tbl_attachment.col_s3relativepath, e.g. `frp/<invoice id>/<file>.pdf`. */
  key: string;
  /** Name the browser should use (tbl_attachment.col_name). */
  fileName: string;
  disposition: Disposition;
}

/** A short-lived URL the frontend can open directly, without the bearer token. */
export interface FileLink {
  url: string;
  fileName: string;
  contentType: string;
  /** ISO timestamp after which the URL stops working. */
  expiresAt: string;
}

/**
 * Where attachment files live. The API hands out links the same way for both drivers,
 * so switching from local disk to S3 at delivery is a config change (STORAGE_DRIVER).
 */
export interface FileStorage {
  readonly driver: StorageDriver;
  getFileLink(request: FileLinkRequest): Promise<FileLink>;
  /** Resolves if the storage can be reached (used by /health/details); rejects with the reason if not. */
  ping(): Promise<void>;
}
