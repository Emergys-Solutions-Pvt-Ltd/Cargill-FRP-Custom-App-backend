import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { DEFAULT_CORS_ORIGINS, validateEnv } from "../../src/config/env.config.js";

/**
 * Cargill's deployment only injects the variables infra defines: DB_* and the bucket as
 * BUCKET_FPBUCKET_*. The API must run on those alone; the app's own names still win when set.
 */
const db = {
  NODE_ENV: "test",
  DB_HOST: "db.example.internal",
  DB_PORT: "5432",
  DB_USERNAME: "frp",
  DB_PASSWORD: "secret",
  DB_NAME: "frp",
};

const infraBucket = {
  BUCKET_FPBUCKET_NAME: "fp-bucket",
  BUCKET_FPBUCKET_REGION: "us-east-1",
  BUCKET_FPBUCKET_ARN: "arn:aws:s3:::fp-bucket",
};

describe("env config", () => {
  it("refuses to start without the database settings", () => {
    assert.throws(
      () => validateEnv({ NODE_ENV: "test" }),
      /Missing required environment variables/,
    );
  });

  it("defaults RBAC_SCHEMA to gold and APP_TYPE to FRP", () => {
    const config = validateEnv(db);
    assert.equal(config.rbacSchema, "gold");
    assert.equal(config.appType, "FRP");
  });

  it("reads the bucket from infra's BUCKET_FPBUCKET_* variables", () => {
    const config = validateEnv({ ...db, ...infraBucket });
    assert.equal(config.awsBucketName, "fp-bucket");
    assert.equal(config.awsRegion, "us-east-1");
  });

  it("prefers STORAGE_S3_BUCKET_* over infra's names when both are set", () => {
    const config = validateEnv({
      ...db,
      ...infraBucket,
      STORAGE_S3_BUCKET_NAME: "override-bucket",
      STORAGE_S3_BUCKET_REGION: "eu-west-1",
    });
    assert.equal(config.awsBucketName, "override-bucket");
    assert.equal(config.awsRegion, "eu-west-1");
  });

  it("serves attachments from S3 when a bucket is configured and STORAGE_DRIVER is unset", () => {
    assert.equal(validateEnv({ ...db, ...infraBucket }).storageDriver, "s3");
  });

  it("stays on local storage when no bucket is configured", () => {
    assert.equal(validateEnv({ ...db, STORAGE_S3_BUCKET_NAME: "" }).storageDriver, "local");
  });

  it("leaves Swagger's Azure AD sign-in off until tenant and client ids are set", () => {
    assert.equal(validateEnv(db).swaggerOAuth, undefined);
    assert.equal(validateEnv({ ...db, AZURE_AD_TENANT_ID: "tenant-1" }).swaggerOAuth, undefined);
  });

  it("points Swagger's Azure AD sign-in at the tenant and this API's own scope", () => {
    const config = validateEnv({
      ...db,
      AZURE_AD_TENANT_ID: "tenant-1",
      AZURE_AD_CLIENT_ID: "api-1",
    });
    assert.deepEqual(config.swaggerOAuth, {
      clientId: "api-1",
      scope: "api://api-1/.default",
      authorizationUrl: "https://login.microsoftonline.com/tenant-1/oauth2/v2.0/authorize",
      tokenUrl: "https://login.microsoftonline.com/tenant-1/oauth2/v2.0/token",
    });
  });

  it("lets SWAGGER_OAUTH_CLIENT_ID and SWAGGER_OAUTH_SCOPE override the defaults", () => {
    const config = validateEnv({
      ...db,
      AZURE_AD_TENANT_ID: "tenant-1",
      AZURE_AD_CLIENT_ID: "api-1",
      SWAGGER_OAUTH_CLIENT_ID: "spa-1",
      SWAGGER_OAUTH_SCOPE: "api://api-1/access_as_user",
    });
    assert.equal(config.swaggerOAuth?.clientId, "spa-1");
    assert.equal(config.swaggerOAuth?.scope, "api://api-1/access_as_user");
  });

  it("strips trailing slashes from CORS_ORIGINS", () => {
    const config = validateEnv({
      ...db,
      CORS_ORIGINS: "https://freightprocessing.dev.cglcloud.in/, http://localhost:5173//",
    });
    assert.deepEqual(config.corsOrigins, [
      "https://freightprocessing.dev.cglcloud.in",
      "http://localhost:5173",
    ]);
  });

  it("never allows any origin in a deployment, even when CORS_ORIGINS is unset, blank or *", () => {
    for (const NODE_ENV of ["production", "stage", undefined]) {
      for (const CORS_ORIGINS of [undefined, "", " , ", "*", "/"]) {
        const config = validateEnv({ ...db, NODE_ENV, CORS_ORIGINS });
        assert.equal(config.corsOrigins, DEFAULT_CORS_ORIGINS, `${NODE_ENV} ${CORS_ORIGINS}`);
      }
    }
    assert.ok(
      DEFAULT_CORS_ORIGINS.every((origin) => /^https:\/\/[a-z.]+\.cglcloud\.in$/.test(origin)),
    );
  });

  it("allows any origin in development when CORS_ORIGINS is unset", () => {
    assert.equal(validateEnv({ ...db, NODE_ENV: "development" }).corsOrigins, true);
  });

  it("keeps an explicit STORAGE_DRIVER=local even with a bucket configured", () => {
    assert.equal(
      validateEnv({ ...db, ...infraBucket, STORAGE_DRIVER: "local" }).storageDriver,
      "local",
    );
  });
});
