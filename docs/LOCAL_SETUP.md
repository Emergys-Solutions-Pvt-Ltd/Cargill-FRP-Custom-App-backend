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

## Known gaps

- **Auth:** protected routes need a real Azure AD token and return 401 without one. Until the team agrees a dev-token approach, comment out `authenticateJwt` and `authorize` locally to test an endpoint, and don't commit that change.
- **RBAC and auth modules:** they still query the HR tables (`app_user` joined to `role`), not `gold.tbl_app_user`, so `/auth` and `/rbac` fail against this database.
- **`npm run build`:** fails until the leftover files from `main` that import `zod` are removed or `zod` is added. `npm run dev` isn't affected.
- **S3:** preview and download need real bucket settings in `.env`.
