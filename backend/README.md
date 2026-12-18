# ShaadiSync backend

Phase 1 establishes the Node.js/TypeScript service foundation, PostgreSQL schema, migrations, sample data, and health endpoints. Authentication, business APIs, and seating optimization are intentionally out of scope.

## Requirements

- Node.js 20.19+ and pnpm 10.34.9 (npm can run the equivalent scripts)
- PostgreSQL 14+ (local service or Docker)

## Setup

```powershell
cd backend
pnpm install
Copy-Item .env.example .env
```

Edit `DATABASE_URL` in `.env` to match your local PostgreSQL connection. The checked-in example is for the optional Compose database.

### Optional local PostgreSQL with Docker Compose

```powershell
docker compose up -d postgres
```

Alternatively, install and start PostgreSQL locally, create a database named `shaadisync`, and set `DATABASE_URL`. No AWS account or credentials are required.

## Database

```powershell
pnpm db:generate
pnpm db:format
pnpm db:migrate:dev
pnpm db:seed
```

Use `pnpm db:migrate:deploy` to apply committed migrations outside development. `pnpm db:validate` checks the Prisma schema, and `pnpm db:studio` opens Prisma Studio. Custom PostgreSQL checks and triggers are in the initial migration; do not generate migrations by editing deployed migration files.

The seed is repeatable and inserts three sample accounts, one wedding event with one admin/host/staff member, five family groups, ten tables, and fifty guests. Seed Cognito subjects and addresses are development-only placeholders.

## Development and production

```powershell
pnpm dev
pnpm typecheck
pnpm test
pnpm lint
pnpm format:check
pnpm build
pnpm start
```

The app listens on `http://localhost:3000` by default. `GET /api/v1/health` checks application status; `GET /api/v1/health/database` checks PostgreSQL. `src/app.ts` exports an Express app separately from the HTTP listener in `src/server.ts`; `src/lambda.ts` exports a handler for a future API Gateway/Lambda deployment.

## Configuration

See `.env.example`. The application validates configuration at startup using Zod. `CORS_ORIGIN` accepts a comma-separated origin allowlist. Do not commit `.env`.

## Architecture

The `src/` layout separates routes, middleware, config, errors, types, and response helpers. `prisma/schema.prisma` is the canonical model definition. Database relationships, integrity guarantees, and the Mermaid ER diagram are documented in [docs/database-schema.md](./docs/database-schema.md); the phase-one endpoint contract is in [docs/api-contracts.md](./docs/api-contracts.md).
