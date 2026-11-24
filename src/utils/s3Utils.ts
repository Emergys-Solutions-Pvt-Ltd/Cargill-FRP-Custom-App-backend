import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getConfig } from "../config/env.config.js";
import logger from "./logger.js";

export interface PreSignedUrlResult {
  url: string;
  fileName: string;
  contentType: string;
}

/** Error shape thrown by `getPreSignedUrl` (mirrors MessageConfig). */
export interface PreSignedUrlError {
  statusFlag: false;
  statusCode: string;
  messageText: string;
}

const PRESIGNED_URL_TTL_SECONDS = 300;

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
};

let s3Client: S3Client | undefined;

/** Lazy-init so config is read after loadConfig() has run. */
const getS3Client = (): S3Client => {
  s3Client ??= new S3Client({ region: getConfig().awsRegion });
  return s3Client;
};

export const getContentTypeFromExtension = (fileName: string): string => {
  const ext = fileName.split(".").pop()?.toLowerCase() ?? "";
  return CONTENT_TYPES[ext] ?? "application/octet-stream";
};

/** Generates a short-lived (5 min) inline-view URL for an S3 object. */
export const getPreSignedUrl = async (filePath: string): Promise<PreSignedUrlResult> => {
  try {
    const fileName = filePath.split("/").pop() ?? "";
    const contentType = getContentTypeFromExtension(fileName);

    const command = new GetObjectCommand({
      Bucket: getConfig().awsBucketName,
      Key: filePath,
      ResponseContentType: contentType,
      ResponseContentDisposition: "inline",
    });

    const url = await getSignedUrl(getS3Client(), command, {
      expiresIn: PRESIGNED_URL_TTL_SECONDS,
    });

    return { url, fileName, contentType };
  } catch (error) {
    logger.error({ err: error }, "Presigned URL Error");
    const err = error as Partial<Error> | undefined;
    const failure: PreSignedUrlError = {
      statusFlag: false,
      statusCode: err?.name ?? "PRESIGNED_URL_ERROR",
      messageText: err?.message ?? "Failed to generate presigned URL",
    };
    throw failure;
  }
};

export default getPreSignedUrl;
