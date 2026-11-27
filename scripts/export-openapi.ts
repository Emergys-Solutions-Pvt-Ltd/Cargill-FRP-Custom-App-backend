// Usage: npm run openapi:export [-- <output path>]   (default: openapi.json in the backend folder)
//
// Writes the same OpenAPI document that GET /api-docs.json serves, e.g. for the frontend team or
// client generation. Building the spec needs no database, so placeholder settings are enough; the
// dev-only auth scheme is left out because NODE_ENV isn't development here.
import fs from "node:fs";
import path from "node:path";

const placeholders: Record<string, string> = {
  NODE_ENV: "test",
  LOG_LEVEL: "silent",
  DB_HOST: "unused",
  DB_PORT: "5432",
  DB_USERNAME: "unused",
  DB_PASSWORD: "unused",
  DB_NAME: "unused",
  RBAC_SCHEMA: "gold",
  APP_TYPE: "FRP",
};
for (const [key, value] of Object.entries(placeholders)) process.env[key] ??= value;
delete process.env.AUTH_DEV_BYPASS;

const { swaggerSpec } = await import("../src/config/swagger.js");

const output = path.resolve(process.argv[2] ?? "openapi.json");
fs.writeFileSync(output, `${JSON.stringify(swaggerSpec, null, 2)}\n`);
process.stdout.write(`OpenAPI document written to ${output}\n`);
