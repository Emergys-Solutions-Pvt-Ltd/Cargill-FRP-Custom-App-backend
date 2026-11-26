import { getConfig } from "../../config/env.config.js";
import { createLocalStorage } from "./local.storage.js";
import { createS3Storage } from "./s3.storage.js";
import type { FileStorage } from "./storage.types.js";

export type { Disposition, FileLink, FileLinkRequest, FileStorage } from "./storage.types.js";

let storage: FileStorage | undefined;

/**
 * The configured file storage. STORAGE_DRIVER=local during development,
 * STORAGE_DRIVER=s3 at delivery; callers don't change.
 */
export const getFileStorage = (): FileStorage => {
  storage ??= getConfig().storageDriver === "s3" ? createS3Storage() : createLocalStorage();
  return storage;
};
