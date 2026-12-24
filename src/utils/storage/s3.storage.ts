import { GetObjectCommand, HeadBucketCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getConfig } from "../../config/env.config.js";
import { getContentTypeFromExtension } from "../s3Utils.js";
import { contentDisposition } from "./local-file-link.js";
import type { FileStorage } from "./storage.types.js";

let client: S3Client | undefined;

const getClient = (): S3Client => {
  client ??= new S3Client({ region: getConfig().awsRegion });
  return client;
};

/** Delivery driver: presigned GET URLs on STORAGE_S3_BUCKET_NAME. */
export const createS3Storage = (): FileStorage => ({
  driver: "s3",
  getFileLink: async ({ key, fileName, disposition }) => {
    const { awsBucketName, fileUrlTtlSeconds } = getConfig();

    const contentType = getContentTypeFromExtension(fileName);
    const command = new GetObjectCommand({
      Bucket: awsBucketName,
      Key: key,
      ResponseContentType: contentType,
      ResponseContentDisposition: contentDisposition(disposition, fileName),
      // Keeps invoice files out of the browser's disk cache.
      ResponseCacheControl: "private, no-cache, no-store",
    });
    const url = await getSignedUrl(getClient(), command, { expiresIn: fileUrlTtlSeconds });

    return {
      url,
      fileName,
      contentType,
      expiresAt: new Date(Date.now() + fileUrlTtlSeconds * 1000).toISOString(),
    };
  },
  // HeadBucket needs s3:ListBucket on the bucket; without it this reports the storage as down.
  ping: async () => {
    await getClient().send(new HeadBucketCommand({ Bucket: getConfig().awsBucketName }));
  },
});
