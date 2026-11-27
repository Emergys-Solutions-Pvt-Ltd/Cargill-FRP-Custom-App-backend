/**
 * Loaded before every test file (node --import). Config is validated lazily by
 * src/config/env.config.ts, and unit tests never connect to a database, so placeholders are enough.
 * `.env` is deliberately not loaded: tests must not depend on a developer's local settings.
 * Values already in the environment (e.g. set by CI) win.
 */
const defaults: Record<string, string> = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  DB_HOST: "localhost",
  DB_PORT: "5432",
  DB_USERNAME: "test",
  DB_PASSWORD: "test",
  DB_NAME: "test",
  RBAC_SCHEMA: "gold",
  GOLD_SCHEMA: "gold",
  APP_TYPE: "FRP",
  FILE_URL_SECRET: "test-file-url-secret-0123456789",
};
for (const [key, value] of Object.entries(defaults)) process.env[key] ??= value;
