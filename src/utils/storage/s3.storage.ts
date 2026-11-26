import { GetObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getConfig } from "../../config/env.config.js";
import { getContentTypeFromExtension } from "../s3Utils.js";
import { contentDisposition } from "./local-file-link.js";
import type { FileStorage } from "./storage.types.js";

let client: S3Client | undefined;

/** Delivery driver: presigned GET URLs on STORAGE_S3_BUCKET_NAME. */
export const createS3Storage = (): FileStorage => ({
  driver: "s3",
  getFileLink: async ({ key, fileName, disposition }) => {
    const { awsRegion, awsBucketName, fileUrlTtlSeconds } = getConfig();
    client ??= new S3Client({ region: awsRegion });

    const contentType = getContentTypeFromExtension(fileName);
    const command = new GetObjectCommand({
      Bucket: awsBucketName,
      Key: key,
      ResponseContentType: contentType,
      ResponseContentDisposition: contentDisposition(disposition, fileName),
    });
    const url = await getSignedUrl(client, command, { expiresIn: fileUrlTtlSeconds });

    return {
      url,
      fileName,
      contentType,
      expiresAt: new Date(Date.now() + fileUrlTtlSeconds * 1000).toISOString(),
    };
  },
});
