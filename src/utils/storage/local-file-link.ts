import { createHmac, timingSafeEqual } from "node:crypto";
import path from "node:path";
import type { Disposition } from "./storage.types.js";

/**
 * Signed links for the local storage driver. They play the role of S3 presigned URLs:
 * the browser opens them directly (iframe preview, download) without the bearer token,
 * and they stop working after `expires`.
 */
export interface LocalFileLinkParams {
  key: string;
  name: string;
  disposition: Disposition;
  /** Unix time in seconds. */
  expires: number;
}

// JSON keeps the fields unambiguous (a newline in one field can't shift it into the next).
const payload = ({ key, name, disposition, expires }: LocalFileLinkParams): string =>
  JSON.stringify([key, name, disposition, expires]);

export const signLocalFileLink = (secret: string, params: LocalFileLinkParams): string =>
  createHmac("sha256", secret).update(payload(params)).digest("base64url");

/** True if the signature matches and the link hasn't expired. */
export const verifyLocalFileLink = (
  secret: string,
  params: LocalFileLinkParams,
  signature: string,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean => {
  if (!Number.isInteger(params.expires) || params.expires < nowSeconds) return false;
  const expected = Buffer.from(signLocalFileLink(secret, params));
  const actual = Buffer.from(signature);
  return expected.length === actual.length && timingSafeEqual(expected, actual);
};

/**
 * Absolute path of `key` inside `root`, or null if the key isn't a plain relative path
 * or points outside the root (e.g. `../../.env`).
 */
export const resolveUnderRoot = (root: string, key: string): string | null => {
  if (!key || key.includes("\0") || path.isAbsolute(key) || /^[a-zA-Z]:/.test(key)) return null;
  const rootAbs = path.resolve(root);
  const target = path.resolve(rootAbs, key);
  return target.startsWith(rootAbs + path.sep) ? target : null;
};

/** Content-Disposition value with a safe ASCII name plus the exact UTF-8 name (RFC 6266). */
export const contentDisposition = (disposition: Disposition, fileName: string): string => {
  const ascii = fileName.replace(/[^\x20-\x7e]|["\\]/g, "_");
  const encoded = encodeURIComponent(fileName).replace(
    /['()*]/g,
    (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${disposition}; filename="${ascii}"; filename*=UTF-8''${encoded}`;
};
