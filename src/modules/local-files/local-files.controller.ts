import { stat } from "node:fs/promises";
import { getConfig } from "../../config/env.config.js";
import { MESSAGES } from "../../constants/message.constants.js";
import asyncWrapper from "../../utils/asyncWrapper.js";
import { getContentTypeFromExtension } from "../../utils/s3Utils.js";
import {
  contentDisposition,
  resolveUnderRoot,
  verifyLocalFileLink,
} from "../../utils/storage/local-file-link.js";
import type { LocalFileQuery } from "./local-files.schema.js";

const isRegularFile = async (filePath: string): Promise<boolean> => {
  try {
    return (await stat(filePath)).isFile();
  } catch {
    return false;
  }
};

/**
 * GET /local-files?key&name&disposition&expires&sig
 * Serves a file from LOCAL_STORAGE_DIR for a link issued by the local storage driver.
 * Only active while STORAGE_DRIVER=local; with S3 the frontend gets presigned URLs instead.
 */
export const getLocalFile = asyncWrapper(async (req, res) => {
  const { storageDriver, fileUrlSecret, localStorageDir } = getConfig();
  if (storageDriver !== "local") return res.sendResponse(MESSAGES.notFound);

  // validate(localFileQuerySchema, "query") has already replaced req.query with the checked value.
  const { sig, ...params } = req.query as unknown as LocalFileQuery;
  if (!verifyLocalFileLink(fileUrlSecret, params, sig)) {
    return res.sendResponse(MESSAGES.fileLinkInvalid);
  }

  const filePath = resolveUnderRoot(localStorageDir, params.key);
  if (!filePath || !(await isRegularFile(filePath))) {
    return res.sendResponse(MESSAGES.fileNotFound);
  }

  res.setHeader("Content-Type", getContentTypeFromExtension(params.name));
  res.setHeader("Content-Disposition", contentDisposition(params.disposition, params.name));
  res.setHeader("Cache-Control", "private, no-cache, no-store");
  // Let the frontend (another origin) show the file in an iframe, as it would an S3 URL.
  res.removeHeader("X-Frame-Options");
  res.removeHeader("Content-Security-Policy");
  res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");

  await new Promise<void>((resolve, reject) => {
    res.sendFile(filePath, { cacheControl: false }, (err) => {
      // Once streaming has started (e.g. the client aborted), there's no error response to send.
      if (err && !res.headersSent) reject(err);
      else resolve();
    });
  });
  return undefined;
});
