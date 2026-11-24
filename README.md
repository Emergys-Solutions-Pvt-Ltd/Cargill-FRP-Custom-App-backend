# Ticketing System Backend (TypeScript)

Express 5 + PostgreSQL REST API, written in TypeScript (strict mode, native ES modules).

## Requirements

- Node.js >= 20.11
- PostgreSQL (RBAC schema + ticket replica schema)

## Getting started

```bash
cp .env.example .env    # fill in values
npm install
npm run dev             # tsx watch mode, pretty logs
```

Swagger UI: `http://localhost:3000/api-docs`

## Scripts

| Script              | What it does                                     |
| ------------------- | ------------------------------------------------ |
| `npm run dev`       | Run `src/server.ts` with hot reload (tsx)        |
| `npm run build`     | Compile `src/` → `dist/` (`tsconfig.build.json`) |
| `npm start`         | Run the compiled server (`dist/server.js`)       |
| `npm run typecheck` | `tsc --noEmit`                                   |
| `npm run lint`      | ESLint (typescript-eslint, flat config)          |
| `npm run format`    | Prettier                                         |

## Project layout

```
src/
  server.ts              entry — loads env/secrets, starts HTTP server, graceful shutdown
  app.ts                 express app (middleware, swagger, routes, 404, error handler)
  config/                env (typed, validated), db pool, secrets (env | vault), swagger
  constants/             response messages (MESSAGES)
  middlewares/           auth (Azure AD JWT), authorize (role), validate (Joi), response, errors
  modules/<name>/        routes → controller → service → model, plus *.types.ts and Joi schemas
  types/                 shared types + Express Request/Response augmentation
  utils/                 logger (pino), asyncWrapper, AppError, S3 presigner, withTransaction
```

## Conventions

- **Imports** use the `.js` extension (required by `"module": "NodeNext"`), e.g. `import x from "./x.js"`.
- **Request bodies** are validated by Joi schemas typed with `Joi.object<Body>()`; controllers receive the
  same `Body` type via `asyncWrapper<Params, ResBody, Body>`.
- **Soft errors** from models/services are returned as `{ error: "CODE" }` (`ErrorResult`) and mapped to
  responses through exhaustive `Record<ErrorCode, MessageConfig>` maps in controllers.
- **Transactions** go through `withTransaction()` — a returned `{ error }` rolls back, anything else commits.
- **SQL**: schema names come from env config; every user value is a bound parameter (`$n`).

## Docker

```bash
docker compose up --build
```

The image is multi-stage: compile TypeScript, install prod-only deps, run `node dist/server.js` as `node`.

See [CONVERSION_NOTES.md](CONVERSION_NOTES.md) for differences from the JavaScript codebase.
