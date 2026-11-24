# JavaScript → TypeScript conversion notes

Source: `cargill-ticketing-system-backend`, branch `nonhrchanges`, **working copy including uncommitted
changes** (base commit `612a3db`). Routes, request/response shapes, SQL and business rules are kept the
same. The items below are the only intentional differences.

## Fixes required to compile/run

The JS working copy could not start as-is; TypeScript surfaced these and they were fixed minimally.

| Where                                                              | JS working copy                                                                                   | TS version                                                                                       |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| `config/secrets.js`                                                | `loadConfig` fully commented out, but `server.js` imports it (ESM load error)                     | `loadConfig` restored; Vault is **opt-in** via `SECRETS_PROVIDER=vault`, otherwise uses env/.env |
| `config/swagger.js` / `app.js`                                     | default export, but `app.js` imports `{ swaggerSpec }`                                            | exports both named and default                                                                   |
| `rbac/rbac.guid.js`                                                | re-exports `getUserGuidByEmail` from `s3Utils.js` (does not exist)                                | removed                                                                                          |
| `utils/s3Utils.js`                                                 | imports `@aws-sdk/*`, not in `package.json`                                                       | added `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner`                                      |
| `package.json`                                                     | invalid JSON (`` `r`n `` artifact); `migrate:guids` points to missing `database/run-migration.js` | rewritten; script dropped                                                                        |
| `rbac.model` `addGroupModel`                                       | uses undefined `resolvedQueueIds`, `resolvedGroupId`, `resolvedCreatedBy`                         | uses `assignedQueueIds`, `groupId`, `createdBy` (as in commit `612a3db`)                         |
| `rbac.model` `assignQueuesToGroupModel`, `assignQueuesToUserModel` | undefined `resolvedQueueIds`                                                                      | `queueIds` (as in commit `612a3db`)                                                              |
| `rbac.model` `toggleUserStatusModel`                               | calls `clearRoleCache` without importing it                                                       | imported from `authorize.middleware`                                                             |
| `ticket.service` `fetchFilterOptions`                              | `task` referenced but its declaration commented out                                               | declared (only used in the currently disabled TASK_ONLY mode)                                    |
| `ticket.controller` `download`                                     | `MESSAGES.s3SignedUrl` missing → crash on success                                                 | message added (200, "Pre-signed URL generated successfully.")                                    |
| `rbac.controller` `addUser`                                        | `MESSAGES.tooManyGroupsForUser` missing → crash                                                   | message added (422)                                                                              |
| `message.constants.js`                                             | duplicate keys (`userDetailsFetched`, `ticketDetailsFetched`, `filterOptionsFetched`)             | de-duplicated (identical values)                                                                 |

## Small behaviour changes

- `POST /rbac/assign-group-to-user`: `TOO_MANY_GROUPS_FOR_USER` now returns **422** `tooManyGroupsForUser`
  (JS fell through to a 200 success with `inserted: undefined`).
- `POST /tickets/get-data` and `/tickets/get-filter-options`: a missing `roleCode` (or a caller with no
  active role in the DB) now returns **403** (JS threw a TypeError → 500). The `authorize` middleware
  already rejects callers with no role, so in practice only the missing-`roleCode` case is reachable.
- RBAC controllers map error codes through exhaustive typed maps. The JS branches for
  `SUPERUSER_REQUIRED_FOR_QUEUE_ASSIGN` and `NOT_SUPERUSER` were dropped because no model returns them;
  adding a new error code to a model now fails `tsc` until it is mapped.
- `addUserModel`: removed two unused lookups (`resolveDepartmentId`, `resolveUserId`) whose results were
  never used. No effect on data written.
- CORS origins are configurable via `CORS_ORIGINS` (comma-separated). Default is the same single origin
  as before (`https://hr.dev.cglcloud.in`).
- `.env` is loaded through `config/load-env.ts` as the first import, so `LOG_LEVEL` etc. from `.env` now
  apply to the logger (in JS, ESM import hoisting evaluated modules before `dotenv.config()`).
- `console.*` replaced with the pino logger.
- Graceful shutdown added: on SIGTERM/SIGINT (exit 0) and on an unhandled promise rejection or uncaught
  exception (exit 1) the server stops accepting connections, lets in-flight requests finish, closes the
  DB pool, then exits. It forces exit after 10 s. (JS crashed immediately on an unhandled rejection.)
- Docker image now builds TypeScript and runs `dist/server.js`.

## Not carried over

- `src/config/index.js` (empty), `src/modules/health/health.model.js` (`export default null`),
  `src/modules/rbac/test.js` (sample JSON, not imported), `ticket.details.model.js` (deleted in working copy).

## Existing quirks kept on purpose (worth reviewing)

- `addUserSchema` declares `departmentIds` (array) but the controller reads `departmentId` → Joi strips it,
  so new users are inserted with `department_id = NULL`.
- `getQueuesSchema` makes `departmentId` an array, but the department query binds it as a single text param.
- `env.config` requires `DB_USERNAME`, while `docker-compose.yml` sets `DB_USER`.
- `req.user.userId` is never populated by `authenticateJwt`; audit columns fall back to user `1`.
- `editUserModel` validates `roleCode` and accepts `phoneNo` but does not update either (code commented out).
- Swagger text still says "AWS Cognito" although auth is Azure AD.
