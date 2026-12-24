# Local setup (FRP)

Run the API against a local Postgres that has the `gold` schema, the tables from `frp_ddl.sql`, and mock rows. Cargill's real data isn't loaded yet, so this is how FRP endpoints are built and tested for now.

## Prerequisites

- Node.js 20.11 or later
- Docker, or your own PostgreSQL 16 instance

## 1. Start the database

```bash
docker compose -f docker-compose.local.yml up -d
```

On first start this runs, in order:

| File                              | What it does                                                                                                                                                                                                                          |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `db/init/00_schema.sql`           | Creates the `gold` schema                                                                                                                                                                                                             |
| `db/init/01_frp_ddl.sql`          | Copy of `frp_ddl.sql`: users, invoice and CCPP tables for Rosario GO, Freight Processing and LATAM, attachments, view logs, and the invoice `search_vector` columns used by global search                                             |
| `db/init/02_seed_mock.sql`        | Mock rows: 3 users, 13 FP / 6 RSO / 6 LFP invoices (the last of each soft-deleted), 43 / 10 / 4 CCPP lines, 6 attachments (one soft-deleted, one on a non-FRP record), 3 download-history rows. Then fills the invoice search vectors |
| `db/init/03_indexes.sql`          | Indexes the API relies on (CCPP by invoice, landing default sort, download history). Also a hand-off to the data team for the shared environments                                                                                     |
| `db/init/04_user_preferences.sql` | Adds `tbl_app_user.col_preferred_language` (`en`/`es`, NULL until picked) for the saved language. Also a hand-off to the data team                                                                                                    |
| `db/init/05_revoked_tokens.sql`   | Adds `tbl_app_user.col_revoked_tokens`, the tokens a user has signed out with. Also a hand-off to the data team                                                                                                                       |

To reset the data: `docker compose -f docker-compose.local.yml down -v`, then `up -d` again.

Without Docker, create a database named `cargill_frp` (in DBeaver, for example) and run the six files in order.

A database created before `04_user_preferences.sql` or `05_revoked_tokens.sql` existed needs the missing files run once by hand (they're safe to re-run), or a reset.

## 2. Configure and run the API

```bash
cp .env.local.example .env
npm install
npm run dev
```

- Health checks (no sign-in needed):
  - `http://localhost:3000/health`: process only, always 200 while it runs (the container probe; `/health/live` is an alias)
  - `http://localhost:3000/health/details`: database, tables, file storage and Azure AD config; 503 if any is down
  - `http://localhost:3000/api/health`: database only
- Swagger UI: `http://localhost:3000/api-docs` (raw spec: `/api-docs.json`, or `npm run openapi:export` to write `openapi.json`)

### Signing in locally (dev bypass)

Protected routes need an Azure AD token. For local work, `.env.local.example` sets `AUTH_DEV_BYPASS=true`: a request **without** a Bearer token may name its user in an `X-Dev-User-Email` header instead. The user must exist in `gold.tbl_app_user`, and the role checks still apply. In Swagger UI, use **Authorize → DevUserEmail**.

| Seed user                          | Role       | Can call                              |
| ---------------------------------- | ---------- | ------------------------------------- |
| `guido_paladino@cargill.local`     | `user`     | `/rso`, `/fp`, `/lfp`, `/attachments` |
| `veronica_cavalleri@cargill.local` | `user`     | same                                  |
| `admin@cargill.local`              | `sysadmin` | `/rbac` (Admin panel)                 |

The API refuses to start with `AUTH_DEV_BYPASS=true` unless `NODE_ENV=development`. A Bearer token, when present, always wins.

## 3. Try the endpoints

Every read is a `POST` with a JSON body. The three apps have the same six endpoints under `/rso`, `/fp` and `/lfp`: `get-invoices`, `get-filter-options`, `get-invoice-details`, `get-ccpp`, `get-email`, `get-attachments`.

```bash
U="X-Dev-User-Email: guido_paladino@cargill.local"
J="Content-Type: application/json"

# Landing list: search, filters, sort, pagination
curl -s -X POST http://localhost:3000/fp/get-invoices -H "$J" -H "$U" \
  -d '{"page":1,"pageSize":10,"globalSearch":"jubecar","status":["Received"],"invoiceDateFrom":"2026-07-01","invoiceDateTo":"2026-07-31","sort":[{"col":"vendorName","dir":"asc"}]}'

# Values for one filter dropdown, under the other active filters
curl -s -X POST http://localhost:3000/rso/get-filter-options -H "$J" -H "$U" -d '{"filterKey":"status"}'

# Detail page
curl -s -X POST http://localhost:3000/fp/get-invoice-details -H "$J" -H "$U" -d '{"id":"a0FRP0000000000001"}'
curl -s -X POST http://localhost:3000/fp/get-ccpp -H "$J" -H "$U" -d '{"id":"a0FRP0000000000001","page":2,"pageSize":8}'
curl -s -X POST http://localhost:3000/lfp/get-email -H "$J" -H "$U" -d '{"id":"a0LFP0000000000001"}'
curl -s -X POST http://localhost:3000/rso/get-attachments -H "$J" -H "$U" -d '{"id":"a0ROS0000000000001"}'

# Attachment link (inline = preview, attachment = download, which is recorded) and its download history
curl -s -X POST http://localhost:3000/attachments/get-link -H "$J" -H "$U" -d '{"attachmentId":"00PFRP000000000001","disposition":"attachment"}'
curl -s -X POST http://localhost:3000/attachments/get-download-history -H "$J" -H "$U" -d '{"attachmentId":"00PFRP000000000001"}'

# Admin
A="X-Dev-User-Email: admin@cargill.local"
curl -s -X POST http://localhost:3000/rbac/get-users -H "$J" -H "$A" -d '{"globalSearch":"guido"}'
```

Useful seed ids: invoices `a0ROS0000000000001`, `a0FRP0000000000001` (40 CCPP lines) and `a0LFP0000000000001` have attachments; `…006` (RSO/LFP) and `a0FRP0000000000013` are soft-deleted, so they return 404. Attachment `00POTH000000000001` belongs to a non-FRP record and must always return 404.

`globalSearch` matches the start of words in the invoice's `search_vector`, which the data team builds from the landing columns. Every word must match, so `jubecar`, `IN-0000407181` and `2026-07` work, but a substring in the middle of a word doesn't.

Landing filters are flat keys: a multi-select takes an array (`status: ["Settled"]`, a single string works too), a date range takes `<key>From` / `<key>To` as `YYYY-MM-DD` (both inclusive). An unknown key is a 422, not silently ignored. The keys per app are in Swagger and in `src/modules/<app>/<app>.fields.ts`.

## 4. Tests

```bash
npm test             # unit tests (no database needed)
npm run typecheck    # src and tests
npm run lint
npm run format:check # Prettier, no writes
```

`test/unit/field-mapping.test.ts` checks every column each app uses against `db/init/01_frp_ddl.sql`, so a typo or a wrong type in a field list fails the build.

## 5. Attachment files

Files are read through `src/utils/storage`, which has two drivers chosen by `STORAGE_DRIVER`. Both use the same key, `tbl_attachment.col_s3relativepath`, and hand the frontend a short-lived URL it can use directly as an iframe `src` or download link.

|                  | `STORAGE_DRIVER=local` (development)                                     | `STORAGE_DRIVER=s3` (delivery) |
| ---------------- | ------------------------------------------------------------------------ | ------------------------------ |
| Where files live | `LOCAL_STORAGE_DIR/<key>` (default `storage/attachments`)                | `STORAGE_S3_BUCKET_NAME/<key>` |
| URL returned     | `PUBLIC_BASE_URL/local-files?...&sig=...`, signed with `FILE_URL_SECRET` | S3 presigned GET URL           |
| Expiry           | `FILE_URL_TTL_SECONDS`                                                   | `FILE_URL_TTL_SECONDS`         |

The mock files for the seed attachments are under `storage/attachments/{frp,rso,lfp}/<invoice id>/`. To add one, put the file at `storage/attachments/<col_s3relativepath>`.

To switch to S3 at delivery, set `STORAGE_S3_BUCKET_NAME` and `STORAGE_S3_BUCKET_REGION`. In Cargill's environments, infra injects `BUCKET_FPBUCKET_NAME` and `BUCKET_FPBUCKET_REGION` instead, and the API reads those when the first pair is unset. With a bucket configured and `STORAGE_DRIVER` unset, the API uses S3; `STORAGE_DRIVER=s3` without a bucket name and region refuses to start. AWS credentials come from the runtime (for example its IAM role), never from config. Upload the files to the bucket with the same keys. No code changes. `GET /local-files` then returns 404.

## Known gaps

- **Rosario GO and LATAM field mappings are provisional** (taken from Figma). The Dec 8 mapping sheet covers them, but the code hasn't been updated to it yet. See [mapping-gaps.md](mapping-gaps.md).
- **Auth in shared environments:** the Azure AD settings (`AZURE_AD_TENANT_ID`, `AZURE_AD_CLIENT_ID`) for Cargill's tenant aren't known yet.
- **Production indexes / statement timeout:** owned by the data team and DevOps (`db/init/03_indexes.sql`).
- **Saved language column:** `tbl_app_user.col_preferred_language` exists only locally until the data team adds it (`db/init/04_user_preferences.sql`). Until then, sign-in still works there and returns `preferredLanguage: null`, but `/auth/update-language` fails (500).
- **Signed-out tokens column:** the same goes for `tbl_app_user.col_revoked_tokens` (`db/init/05_revoked_tokens.sql`). Until it exists, everything works except `POST /auth/logout`, which fails (500), so a token keeps working after sign-out until it expires.
