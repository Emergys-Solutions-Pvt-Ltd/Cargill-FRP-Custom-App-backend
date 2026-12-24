import { randomBytes } from "node:crypto";
import path from "node:path";

/** Where attachment files are read from: local disk during development, S3 at delivery. */
export type StorageDriver = "local" | "s3";

export interface DbConfig {
  readonly host: string;
  readonly port: string;
  readonly user: string;
  readonly password: string;
  readonly database: string;
  /** TLS to Postgres; on unless DB_SSL=false (local Postgres usually has SSL off). */
  readonly ssl: boolean;
  /** Max pool connections (DB_POOL_MAX, default 10). Keep low behind the Supabase pooler. */
  readonly poolMax: number;
  /**
   * DB_STATEMENT_TIMEOUT_MS: per-statement limit sent on connect. Unset by default because transaction
   * poolers can reject startup parameters; in production prefer `ALTER ROLE … SET statement_timeout`.
   */
  readonly statementTimeoutMs: number | undefined;
}

export interface RateLimitConfig {
  /** RATE_LIMIT_WINDOW_MS (default 60 000). */
  readonly windowMs: number;
  /** RATE_LIMIT_MAX: requests per client IP per window (default 300). */
  readonly max: number;
}

/** Azure AD sign-in from Swagger UI's Authorize button (authorization code + PKCE). */
export interface SwaggerOAuthConfig {
  /** SWAGGER_OAUTH_CLIENT_ID, else AZURE_AD_CLIENT_ID: the registration that has the SPA redirect URI. */
  readonly clientId: string;
  /** SWAGGER_OAUTH_SCOPE, else `api://<AZURE_AD_CLIENT_ID>/.default`. */
  readonly scope: string;
  readonly authorizationUrl: string;
  readonly tokenUrl: string;
}

export interface AppConfig {
  readonly port: number;
  readonly env: string | undefined;
  readonly db: DbConfig;
  /** RBAC_SCHEMA (default "gold"): schema holding the users table (tbl_app_user). */
  readonly rbacSchema: string;
  /** APP_TYPE (default "FRP"): returned to the frontend by /auth/verify-access. */
  readonly appType: string;
  /** Schema holding the FRP gold tables (tbl_frp_*, tbl_ros_*, tbl_lfp_*, tbl_attachment). */
  readonly goldSchema: string;
  readonly tenantId: string | undefined;
  readonly clientId: string | undefined;
  readonly awsRegion: string | undefined;
  readonly mlopsawsRoleArn: string | undefined;
  readonly awsBucketName: string | undefined;
  /**
   * CORS_ORIGINS (comma-separated, trailing slashes ignored). When unset, empty or "*": `true`
   * (any origin) in development/test, else DEFAULT_CORS_ORIGINS, and app.ts logs a warning.
   */
  readonly corsOrigins: readonly string[] | true;
  /** TRUST_PROXY: number of reverse-proxy hops in front of the API (0 = none). Needed for client IPs. */
  readonly trustProxy: number;
  readonly rateLimit: RateLimitConfig;
  /** JSON_BODY_LIMIT: max request body size (default "100kb"). */
  readonly jsonBodyLimit: string;
  /**
   * AUTH_DEV_BYPASS=true: accept an `X-Dev-User-Email` header instead of an Azure AD token.
   * Local development only — the API refuses to start with it unless NODE_ENV=development.
   */
  readonly authDevBypass: boolean;
  /** STORAGE_DRIVER: "local" or "s3". Unset: "s3" when a bucket is configured, else "local". */
  readonly storageDriver: StorageDriver;
  /** LOCAL_STORAGE_DIR: root folder for the local driver. Attachment keys are paths under it. */
  readonly localStorageDir: string;
  /** PUBLIC_BASE_URL: this API's public address, used to build absolute local file links. */
  readonly publicBaseUrl: string;
  /** FILE_URL_SECRET: signs local file links. A random one is used per process if unset. */
  readonly fileUrlSecret: string;
  /** FILE_URL_TTL_SECONDS: lifetime of a file link (local signed link or S3 presigned URL). */
  readonly fileUrlTtlSeconds: number;
  /** Set when AZURE_AD_TENANT_ID and AZURE_AD_CLIENT_ID are: Swagger UI can then sign in with Azure AD. */
  readonly swaggerOAuth: SwaggerOAuthConfig | undefined;
}

const REQUIRED_ENV = ["DB_HOST", "DB_PORT", "DB_USERNAME", "DB_PASSWORD", "DB_NAME"] as const;

type RequiredEnvKey = (typeof REQUIRED_ENV)[number];

/** Environments where any browser origin is allowed when CORS_ORIGINS is unset. */
const LOCAL_ENVS: ReadonlySet<string> = new Set(["development", "test"]);

/**
 * The deployed frontends, allowed when CORS_ORIGINS is unset outside development/test. The API must
 * start without that variable, but must never answer every website. Production's address isn't
 * listed: set CORS_ORIGINS there.
 */
export const DEFAULT_CORS_ORIGINS: readonly string[] = Object.freeze([
  "https://freightprocessing.dev.cglcloud.in",
  "https://freightprocessing.stage.cglcloud.in",
]);

/** Positive integer from an env value, or the fallback when unset/invalid. */
const parsePositiveInt = (value: string | undefined, fallback: number): number => {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : fallback;
};

const parseBool = (value: string | undefined): boolean => value?.trim().toLowerCase() === "true";

const parseList = (value: string | undefined): string[] | undefined => {
  const list = value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list && list.length > 0 ? list : undefined;
};

/** First non-blank value among `names`, in order. */
const firstSet = (source: NodeJS.ProcessEnv, ...names: string[]): string | undefined =>
  names.map((name) => source[name]?.trim()).find(Boolean);

const parseStorageDriver = (value: string): StorageDriver => {
  const driver = value.trim().toLowerCase();
  if (driver !== "local" && driver !== "s3") {
    throw new Error(`STORAGE_DRIVER must be "local" or "s3", got "${value}"`);
  }
  return driver;
};

/**
 * Swagger UI's Azure AD sign-in. The token it gets must pass authenticateJwt, so the default scope is
 * this API's own (`api://<AZURE_AD_CLIENT_ID>/.default`).
 */
const parseSwaggerOAuth = (
  source: NodeJS.ProcessEnv,
  tenantId: string | undefined,
  apiClientId: string | undefined,
): SwaggerOAuthConfig | undefined => {
  if (!tenantId || !apiClientId) return undefined;
  const authority = `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0`;
  return Object.freeze({
    clientId: source.SWAGGER_OAUTH_CLIENT_ID?.trim() || apiClientId,
    scope: source.SWAGGER_OAUTH_SCOPE?.trim() || `api://${apiClientId}/.default`,
    authorizationUrl: `${authority}/authorize`,
    tokenUrl: `${authority}/token`,
  });
};

/** Validates `source` (process.env by default) into the app config. Exported for tests. */
export const validateEnv = (source: NodeJS.ProcessEnv = process.env): AppConfig => {
  const missing = REQUIRED_ENV.filter((field) => !source[field]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  // Safe after the check above.
  const env = source as Record<RequiredEnvKey, string> & NodeJS.ProcessEnv;

  const db: DbConfig = Object.freeze({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: (env.DB_SSL ?? "true").trim().toLowerCase() !== "false",
    poolMax: Number(env.DB_POOL_MAX) || 10,
    statementTimeoutMs: env.DB_STATEMENT_TIMEOUT_MS
      ? parsePositiveInt(env.DB_STATEMENT_TIMEOUT_MS, 15_000)
      : undefined,
  });

  const port = Number(env.PORT) || 3000;
  const nodeEnv = env.NODE_ENV?.trim().toLowerCase();
  // Cargill's deployment injects the bucket only under infra's names (BUCKET_FPBUCKET_*).
  const bucketName = firstSet(env, "STORAGE_S3_BUCKET_NAME", "BUCKET_FPBUCKET_NAME");
  const bucketRegion = firstSet(env, "STORAGE_S3_BUCKET_REGION", "BUCKET_FPBUCKET_REGION");
  const storageDriver = parseStorageDriver(
    env.STORAGE_DRIVER?.trim() || (bucketName ? "s3" : "local"),
  );

  if (storageDriver === "s3" && (!bucketName || !bucketRegion)) {
    throw new Error(
      "STORAGE_DRIVER=s3 needs a bucket name and region " +
        "(STORAGE_S3_BUCKET_NAME/REGION or BUCKET_FPBUCKET_NAME/REGION)",
    );
  }

  const authDevBypass = parseBool(env.AUTH_DEV_BYPASS);
  if (authDevBypass && nodeEnv !== "development") {
    throw new Error("AUTH_DEV_BYPASS=true is only allowed with NODE_ENV=development");
  }

  // Browsers send Origin without a trailing slash, and cors matches it exactly.
  const corsList = parseList(env.CORS_ORIGINS)
    ?.map((origin) => origin.replace(/\/+$/, ""))
    .filter((origin) => origin && origin !== "*");
  const corsFallback = LOCAL_ENVS.has(nodeEnv ?? "") ? true : DEFAULT_CORS_ORIGINS;

  const trustProxy = Number(env.TRUST_PROXY ?? 0);
  if (!Number.isInteger(trustProxy) || trustProxy < 0) {
    throw new Error(`TRUST_PROXY must be a hop count (0, 1, 2, …), got "${env.TRUST_PROXY ?? ""}"`);
  }

  return Object.freeze({
    port,
    env: env.NODE_ENV,
    db,
    rbacSchema: env.RBAC_SCHEMA?.trim() || "gold",
    appType: env.APP_TYPE?.trim() || "FRP",
    goldSchema: env.GOLD_SCHEMA?.trim() || "gold",
    tenantId: env.AZURE_AD_TENANT_ID,
    clientId: env.AZURE_AD_CLIENT_ID,
    awsRegion: bucketRegion,
    mlopsawsRoleArn: env.STORAGE_S3_BUCKET_ARN,
    awsBucketName: bucketName,
    corsOrigins: corsList?.length ? Object.freeze(corsList) : corsFallback,
    trustProxy,
    rateLimit: Object.freeze({
      windowMs: parsePositiveInt(env.RATE_LIMIT_WINDOW_MS, 60_000),
      max: parsePositiveInt(env.RATE_LIMIT_MAX, 300),
    }),
    jsonBodyLimit: env.JSON_BODY_LIMIT?.trim() || "100kb",
    authDevBypass,
    storageDriver,
    localStorageDir: path.resolve(env.LOCAL_STORAGE_DIR?.trim() || "storage/attachments"),
    publicBaseUrl: (env.PUBLIC_BASE_URL?.trim() || `http://localhost:${port}`).replace(/\/+$/, ""),
    fileUrlSecret: env.FILE_URL_SECRET?.trim() || randomBytes(32).toString("hex"),
    fileUrlTtlSeconds: Number(env.FILE_URL_TTL_SECONDS) || 300,
    swaggerOAuth: parseSwaggerOAuth(
      env,
      env.AZURE_AD_TENANT_ID?.trim(),
      env.AZURE_AD_CLIENT_ID?.trim(),
    ),
  });
};

let configInstance: AppConfig | undefined;

/** Lazily validates and returns the frozen app config (after `loadConfig()` has run). */
export const getConfig = (): AppConfig => {
  configInstance ??= validateEnv();
  return configInstance;
};
