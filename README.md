# Cargill Freight Processing – REST API

Node.js + Express 5 + TypeScript API backing the screens in `../frontend`
(Login, Invoices, Invoice Detail, Team Assignment, Settings > Users, Settings > Configuration).

This is the **read-only** companion of Invoice Processing. It has its **own PostgreSQL database**
(schema `app`, scripts in [`../database/postgres`](../database/postgres/README.md)) holding the same
invoices, but the app cannot create or change them:

| Area | In this app |
|---|---|
| Invoices (list, detail, attachments, source email) | Read only |
| Settings > Configuration (master data) | Read only |
| Settings > Users (roles, app access, status) | Editable – access control |
| Team Assignment (team / queue membership) | Editable – access control |
| SAP integration | Removed |

`test/unit/read-only.test.ts` fails if a write endpoint is added back to the invoice, master data or
lookup routes.

## API documentation (Swagger)

With the server running:

| URL | What |
|---|---|
| `http://localhost:4200/api/docs` | Swagger UI. Log in with `POST /auth/login`, then click **Authorize** and paste the token |
| `http://localhost:4200/api/docs/openapi.json` | OpenAPI 3 document (JSON) |
| `http://localhost:4200/api/docs/openapi.json?download=1` | Same document, downloaded |

`npm run openapi:export` writes the document to `openapi.json` (or a path you pass after `--`).
The spec is maintained by hand in [`src/docs/openapi.ts`](src/docs/openapi.ts); update it when a route changes.

## Setup

1. Create this app's own database (see [database/postgres/README.md](../database/postgres/README.md)).
   Use a separate database from Invoice Processing – `deploy_schema.sql` recreates every `app.usp_*`
   function, and this copy no longer contains the SAP integration ones:
   ```bash
   export PGPASSWORD='<password>'
   psql "host=<host> port=5432 dbname=<db> user=<user> sslmode=require" -f ../database/postgres/reset_schema.sql
   psql "host=<host> port=5432 dbname=<db> user=<user> sslmode=require" -f ../database/postgres/seed.sql
   ```
2. Configure: copy `.env.example` to `.env` and fill in the database connection and secrets.
   `.env` is git-ignored; never commit real credentials. Quote `DB_PASSWORD` if it contains `#`.
   `STORAGE_DIR` must hold the PDF files referenced by `invoice_attachments.storage_path`.
3. Run:
   ```bash
   npm install
   npm run dev        # watch mode on http://localhost:4200
   npm run build && npm start
   ```

Ports 4200 (API), 5174 (frontend dev server) and 8081 (frontend container) differ from Invoice
Processing's (4000 / 5173 in dev, 4100 / 8080 in Docker), so both apps can run side by side.

**Docker**: `docker compose up -d --build` in this folder runs the API on :4200 using `.env`
(`--profile local-db` adds a seeded local PostgreSQL on :5433).

Seeded demo logins (password `password`): `admin@cargill.com` (Admin), `GP.user@cargill.com`,
`sjo.user@cargill.com`, `rospbu.user@cargill.com`, `GP.sjo.user@cargill.com`,
`sjo.rospbu.user@cargill.com`, `user@cargill.com`. The short usernames (`admin`, `GP`, `sjo`, ...) also work,
and logins are case-insensitive.

## Project layout

```
src/
  app.ts, server.ts         Express app + bootstrap
  config/env.ts             zod-validated environment
  db/pool.ts                pg connection pool (+ DATE / NUMERIC / BIGINT parsing)
  db/procedures.ts          callFunction() for app.usp_* functions
  docs/                     OpenAPI document + Swagger UI routes
  middleware/               JWT auth, admin / app-access guards, error handler
  modules/<feature>/        *.routes.ts (HTTP + validation) and *.repository.ts (function calls)
  utils/                    pagination, formatting, signed file URLs, validation
scripts/                    hash-password, export-openapi
test/                       node:test suites (npm test)
storage/attachments/        invoice PDFs referenced by invoice_attachments.storage_path
```

## Data access

All data access goes through the `app.usp_*` PostgreSQL functions in
`../database/postgres/procedures`; the only inline SQL is the `SELECT 1` health check.
`callFunction('usp_user_list', { p_search: 'x', p_page: 1 })` runs
`SELECT * FROM app.usp_user_list(p_search => $1, p_page => $2)` with bound parameters. Function and
argument names are checked against a whitelist pattern.

Function errors become HTTP responses in `middleware/errorHandler.ts`:

| SQLSTATE | HTTP |
|---|---|
| `CA400` (raised by functions) | 400 Bad Request |
| `CA404` | 404 Not Found |
| `CA409` | 409 Conflict |
| `23505` unique violation | 409 |
| `23502` / `23503` / `23514`, `22P02` … | 400 |

## Access model

- `applications` (`GP`, `sjo`, `rospbu`) carry permissions; users are assigned to them via `user_applications`.
- `app_modules` maps every UI route slug (`/app/:appId`) to its application.
- Admins can access every app plus Admin > Users and Team Assignment.

## Endpoints (all under `/api`)

The full contract, with request and response schemas, is in Swagger at `/api/docs`. Summary:

| Method | Path | Screen | Notes |
|---|---|---|---|
| GET | `/health` | – | DB connectivity |
| GET | `/docs`, `/docs/openapi.json` | – | Swagger UI / OpenAPI JSON (`?download=1`) |
| POST | `/auth/login` | Login | `{ username, password, isAD }` → user + `token`. Azure AD returns 501 (not configured yet) |
| GET | `/apps/:appId/invoices` | Invoices | `search`, `status` (`ALL`/Pending/…), `page`, `limit` |
| GET | `/invoices/:invoiceId` | Invoice Detail | Header, `attachments`, `lineItems`, `ccpps`, source email |
| GET | `/files/attachments/:id?expires&sig` | PDF preview / download | Signed, short-lived URL (works in `<iframe>`); `&download=1` forces download |
| GET | `/apps/:appId/config` | Team Assignment (admin) | `team`, `search`, `page`, `limit` → teams, members |
| POST | `/apps/:appId/config/members` | Add Member | `{ name, email, alias?, team }` |
| DELETE | `/apps/:appId/config/members` | Remove Selected | `{ ids: [] }` |
| GET | `/users` | Admin > Users | `search`, `appFilter`, `roleFilter`, `page`, `limit` |
| POST | `/users` | Add User modal | `{ name, email, role, assignedApps, authProvider?, password? }` (AD users by default) |
| PUT | `/users/:id` | Admin > Users | `{ name?, role?, status?, assignedApps? }` |
| PATCH | `/users/:id/status` | Activate / Suspend toggle | `{ status? }`; omitting it flips the current status |
| DELETE | `/users/:id` | Admin > Users "Delete" | Keeps their invoices / team history; you cannot delete yourself |
| GET | `/lookups` | Status filter / pills | `statuses: [{ code, name, color }]` |

## Frontend

The frontend calls `/api/...` and Vite proxies it to `http://localhost:4200`
(override with `VITE_API_PROXY_TARGET`; see `frontend/vite.config.js`).
