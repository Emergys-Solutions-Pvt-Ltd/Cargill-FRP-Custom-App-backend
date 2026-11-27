import type { ErrorResult } from "../../types/common.js";
import { getFileStorage } from "../../utils/storage/index.js";
import { buildPagination } from "../invoice-common/invoice-common.sql.js";
import {
  countDownloads,
  findFrpAttachment,
  queryDownloadHistory,
  recordDownload,
} from "./attachments.model.js";
import type {
  AttachmentLink,
  DownloadHistory,
  DownloadHistoryBody,
  Downloader,
  FileLinkBody,
  FileLinkError,
} from "./attachments.types.js";

/**
 * A short-lived link to preview (`inline`) or download (`attachment`) an attachment, from the
 * configured storage (local signed link or S3 presigned URL).
 *
 * A download is recorded (history row + counter) before the link is returned, so the client
 * can't skip it; if recording fails, no link is handed out. Previews aren't recorded.
 */
export const createAttachmentLink = async (
  { attachmentId, disposition }: FileLinkBody,
  downloader: Downloader,
): Promise<AttachmentLink | ErrorResult<FileLinkError>> => {
  const attachment = await findFrpAttachment(attachmentId);
  if (!attachment) return { error: "ATTACHMENT_NOT_FOUND" };
  if (!attachment.storageKey) return { error: "FILE_NOT_FOUND" };

  const link = await getFileStorage().getFileLink({
    key: attachment.storageKey,
    fileName: attachment.fileName || attachment.storageKey.split("/").pop() || attachmentId,
    disposition,
  });

  if (disposition === "attachment") {
    const recordedAt = await recordDownload(attachmentId, downloader);
    if (!recordedAt) return { error: "ATTACHMENT_NOT_FOUND" };
  }

  return { attachmentId, disposition, ...link };
};

/** Who downloaded an attachment and when, newest first. Null if the attachment isn't an FRP one. */
export const fetchDownloadHistory = async ({
  attachmentId,
  page,
  pageSize,
}: DownloadHistoryBody): Promise<DownloadHistory | null> => {
  const attachment = await findFrpAttachment(attachmentId);
  if (!attachment) return null;

  const [history, total] = await Promise.all([
    queryDownloadHistory(attachmentId, pageSize, (page - 1) * pageSize),
    countDownloads(attachmentId),
  ]);

  return {
    attachmentId,
    fileName: attachment.fileName,
    history,
    pagination: buildPagination(total, page, pageSize),
  };
};
