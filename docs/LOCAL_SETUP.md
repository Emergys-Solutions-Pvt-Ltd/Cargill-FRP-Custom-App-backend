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

| File                       | What it does                                                                                                                  |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `db/init/00_schema.sql`    | Creates the `gold` schema                                                                                                     |
| `db/init/01_frp_ddl.sql`   | Copy of `frp_ddl.sql`: users, invoice and CCPP tables for Rosario GO, Freight Processing and LATAM, attachments, view logs    |
| `db/init/02_seed_mock.sql` | Mock rows: 3 users, 13 FP invoices (one soft-deleted), 43 FP CCPP lines, 5 RSO and 5 LFP invoices, 3 attachments, 2 view logs |

To reset the data: `docker compose -f docker-compose.local.yml down -v`, then `up -d` again.

Without Docker, create a database named `cargill_frp` (in DBeaver, for example) and run the three files in order.

## 2. Configure and run the API

```bash
cp .env.local.example .env
npm install
npm run dev
```

- Health check: `http://localhost:3000/health`
- Swagger UI: `http://localhost:3000/api-docs`

## 3. Try the Freight Processing endpoints

The seed data includes FP invoice `a0FRP0000000000001`, which has 40 CCPP lines and 2 attachments. `a0FRP0000000000013` is soft-deleted, so it returns 404.

```bash
curl -s -X POST http://localhost:3000/fp/get-invoice-details \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{"id":"a0FRP0000000000001"}'

curl -s -X POST http://localhost:3000/fp/get-ccpp \
  -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
  -d '{"id":"a0FRP0000000000001","page":2,"pageSize":8}'
```

## 4. Attachment files

Files are read through `src/utils/storage`, which has two drivers chosen by `STORAGE_DRIVER`. Both use the same key, `tbl_attachment.col_s3relativepath`, and hand the frontend a short-lived URL it can use directly as an iframe `src` or download link.

|                  | `STORAGE_DRIVER=local` (development)                                     | `STORAGE_DRIVER=s3` (delivery) |
| ---------------- | ------------------------------------------------------------------------ | ------------------------------ |
| Where files live | `LOCAL_STORAGE_DIR/<key>` (default `storage/attachments`)                | `STORAGE_S3_BUCKET_NAME/<key>` |
| URL returned     | `PUBLIC_BASE_URL/local-files?...&sig=...`, signed with `FILE_URL_SECRET` | S3 presigned GET URL           |
| Expiry           | `FILE_URL_TTL_SECONDS`                                                   | `FILE_URL_TTL_SECONDS`         |

The mock files for the seed attachments are under `storage/attachments/frp/a0FRP0000000000001/`. To add one, put the file at `storage/attachments/<col_s3relativepath>`.

In code, get a link with:

```ts
import { getFileStorage } from "../../utils/storage/index.js";

const link = await getFileStorage().getFileLink({
  key: attachment.col_s3relativepath,
  fileName: attachment.col_name,
  disposition: "inline", // "attachment" to download
});
```

To switch to S3 at delivery, set `STORAGE_DRIVER=s3` plus `STORAGE_S3_BUCKET_NAME` and `STORAGE_S3_BUCKET_REGION`; the API refuses to start if either is missing. Upload the files to the bucket with the same keys. No code changes. `GET /local-files` then returns 404.

## Known gaps

- **Auth:** protected routes need a real Azure AD token and return 401 without one. Until the team agrees a dev-token approach, comment out `authenticateJwt` and `authorize` locally to test an endpoint, and don't commit that change.
- **RBAC and auth modules:** they still query the HR tables (`app_user` joined to `role`), not `gold.tbl_app_user`, so `/auth` and `/rbac` fail against this database.
- **`npm run build`:** fails until the leftover files from `main` that import `zod` are removed or `zod` is added. `npm run dev` isn't affected.
- **Attachment endpoints:** the FP attachment list, preview/download link and download history endpoints aren't built yet; they will use `getFileStorage()`. The old `ticket` attachment code still calls `getPreSignedUrl` directly.
