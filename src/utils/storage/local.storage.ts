import { access, constants } from "node:fs/promises";
import { getConfig } from "../../config/env.config.js";
import { getContentTypeFromExtension } from "../s3Utils.js";
import { signLocalFileLink } from "./local-file-link.js";
import type { FileStorage } from "./storage.types.js";

/** Route that serves files for the local driver (see modules/local-files). */
export const LOCAL_FILES_PATH = "/local-files";

/** Development driver: files under LOCAL_STORAGE_DIR, served through signed links. */
export const createLocalStorage = (): FileStorage => ({
  driver: "local",
  getFileLink: ({ key, fileName, disposition }) => {
    const { fileUrlSecret, fileUrlTtlSeconds, publicBaseUrl } = getConfig();
    const expires = Math.floor(Date.now() / 1000) + fileUrlTtlSeconds;
    const sig = signLocalFileLink(fileUrlSecret, { key, name: fileName, disposition, expires });
    const query = new URLSearchParams({
      key,
      name: fileName,
      disposition,
      expires: String(expires),
      sig,
    });

    return Promise.resolve({
      url: `${publicBaseUrl}${LOCAL_FILES_PATH}?${query.toString()}`,
      fileName,
      contentType: getContentTypeFromExtension(fileName),
      expiresAt: new Date(expires * 1000).toISOString(),
    });
  },
  ping: () => access(getConfig().localStorageDir, constants.R_OK),
});
