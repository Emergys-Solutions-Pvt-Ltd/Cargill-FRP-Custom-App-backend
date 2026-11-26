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
}

export interface AppConfig {
  readonly port: number;
  readonly env: string | undefined;
  readonly db: DbConfig;
  /** Schema holding RBAC tables (app_user, role, department, groups, queue, ...). */
  readonly rbacSchema: string;
  /** "HR" | "GENERIC" */
  readonly appType: string;
  /** Schema holding replicated ticket tables. */
  readonly ticketSchema: string;
  /** Schema holding the FRP gold tables (tbl_frp_*, tbl_ros_*, tbl_lfp_*, tbl_attachment). */
  readonly goldSchema: string;
  readonly tenantId: string | undefined;
  readonly clientId: string | undefined;
  readonly awsRegion: string | undefined;
  readonly mlopsawsRoleArn: string | undefined;
  readonly awsBucketName: string | undefined;
  readonly corsOrigins: readonly string[];
}

const REQUIRED_ENV = [
  "DB_HOST",
  "DB_PORT",
  "DB_USERNAME",
  "DB_PASSWORD",
  "DB_NAME",
  "RBAC_SCHEMA",
  "APP_TYPE",
  "TICKET_SCHEMA",
] as const;

type RequiredEnvKey = (typeof REQUIRED_ENV)[number];

const DEFAULT_CORS_ORIGINS = ["https://hr.dev.cglcloud.in"];

const parseList = (value: string | undefined): string[] | undefined => {
  const list = value
    ?.split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  return list && list.length > 0 ? list : undefined;
};

const validateEnv = (): AppConfig => {
  const missing = REQUIRED_ENV.filter((field) => !process.env[field]);

  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }

  // Safe after the check above.
  const env = process.env as Record<RequiredEnvKey, string> & NodeJS.ProcessEnv;

  const db: DbConfig = Object.freeze({
    host: env.DB_HOST,
    port: env.DB_PORT,
    user: env.DB_USERNAME,
    password: env.DB_PASSWORD,
    database: env.DB_NAME,
    ssl: (env.DB_SSL ?? "true").trim().toLowerCase() !== "false",
    poolMax: Number(env.DB_POOL_MAX) || 10,
  });

  return Object.freeze({
    port: Number(env.PORT) || 3000,
    env: env.NODE_ENV,
    db,
    rbacSchema: env.RBAC_SCHEMA,
    appType: env.APP_TYPE,
    ticketSchema: env.TICKET_SCHEMA,
    goldSchema: env.GOLD_SCHEMA?.trim() || "gold",
    tenantId: env.AZURE_AD_TENANT_ID,
    clientId: env.AZURE_AD_CLIENT_ID,
    awsRegion: env.STORAGE_S3_BUCKET_REGION,
    mlopsawsRoleArn: env.STORAGE_S3_BUCKET_ARN,
    awsBucketName: env.STORAGE_S3_BUCKET_NAME,
    corsOrigins: Object.freeze(parseList(env.CORS_ORIGINS) ?? DEFAULT_CORS_ORIGINS),
  });
};

let configInstance: AppConfig | undefined;

/** Lazily validates and returns the frozen app config (after `loadConfig()` has run). */
export const getConfig = (): AppConfig => {
  configInstance ??= validateEnv();
  return configInstance;
};
