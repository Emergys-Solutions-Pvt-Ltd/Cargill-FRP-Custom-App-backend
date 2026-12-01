/** Content types for the attachment extensions the archive holds; anything else downloads as binary. */
const CONTENT_TYPES: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  txt: "text/plain",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  eml: "message/rfc822",
  msg: "application/vnd.ms-outlook",
};

const BINARY = "application/octet-stream";

export const getContentTypeFromExtension = (fileName: string): string => {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[ext] ?? BINARY;
};

/** Kind of file an attachment is; the frontend maps it to an icon and a label. */
export const ATTACHMENT_FILE_TYPES = [
  "pdf",
  "image",
  "word",
  "excel",
  "powerpoint",
  "email",
  "text",
  "other",
] as const;
export type AttachmentFileType = (typeof ATTACHMENT_FILE_TYPES)[number];

/** First match wins, so text/csv is caught as `excel` before the generic `text/`. */
const FILE_TYPE_BY_MIME: ReadonlyArray<readonly [RegExp, AttachmentFileType]> = [
  [/^application\/pdf$/, "pdf"],
  [/^image\//, "image"],
  [/msword|wordprocessingml/, "word"],
  [/ms-excel|spreadsheetml|^text\/csv$/, "excel"],
  [/ms-powerpoint|presentationml/, "powerpoint"],
  [/^message\/rfc822$|ms-outlook/, "email"],
  [/^text\//, "text"],
];

/**
 * The attachment's file type. A known extension decides, since that is how the file is served
 * (getContentTypeFromExtension); otherwise the content type stored in Remedyforce does.
 */
export const getAttachmentFileType = (
  fileName: string | null,
  contentType: string | null,
): AttachmentFileType => {
  const fromName = getContentTypeFromExtension(fileName ?? "");
  const mime = (fromName === BINARY ? (contentType ?? "") : fromName)
    .split(";")[0]
    .trim()
    .toLowerCase();
  return FILE_TYPE_BY_MIME.find(([pattern]) => pattern.test(mime))?.[1] ?? "other";
};
