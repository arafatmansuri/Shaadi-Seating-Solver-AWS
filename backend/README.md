# ShaadiSync backend

The backend provides the Node.js/TypeScript Express 5 service, PostgreSQL schema, migrations, sample data, health endpoints, authentication and event onboarding APIs, venue table/layout APIs, guest/family/constraint CRUD, RSVP & check-in APIs, seating plans (approve/publish with hard-constraint gate), deterministic Node.js seating optimization solver, and privacy-safe public table finder lookup.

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

Alternatively, install and start PostgreSQL locally, create a database named `shaadisync`, and set `DATABASE_URL`.

## Database

```powershell
pnpm db:generate
pnpm db:format
pnpm db:migrate:dev
pnpm db:seed
```

Use `pnpm db:migrate:deploy` to apply committed migrations outside development. `pnpm db:validate` checks the Prisma schema, and `pnpm db:studio` opens Prisma Studio. Custom PostgreSQL checks and triggers are in the initial migration; do not generate migrations by editing deployed migration files.

The seed is repeatable and inserts three sample accounts, one wedding event with one admin/host/staff member, five family groups, 45 tables (450 seats), and 50 guests. Seed Cognito subjects and addresses are development-only placeholders.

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

### Amazon Cognito

The backend accepts Cognito **access tokens** in `Authorization: Bearer <access_token>`. Set `AWS_REGION`, `COGNITO_USER_POOL_ID`, and `COGNITO_CLIENT_ID`. Production startup requires all three and refuses `ENABLE_LOCAL_TEST_AUTH=true`. `COGNITO_REQUIRED_SCOPES` may contain a space-separated list of scopes required for all API access; leave it empty when the app client does not require custom scopes.

Create a Cognito User Pool in the selected AWS region, enable email as a sign-in attribute, and require email verification. Create a public app client for the React SPA with **no client secret**, enable the frontend's chosen sign-up/sign-in flow, and configure its exact callback and logout URLs. Enable the `openid`, `email`, and `profile` OAuth scopes and the `aws.cognito.signin.user.admin` scope so the backend can call Cognito `GetUser` when a verified access token omits profile attributes. Do not put an app-client secret in the frontend or backend. No AWS IAM credentials are needed for `GetUser`; the verified user's access token is used.

Copy the User Pool ID and app client ID into the backend environment. Configure the React app with the same region, pool ID, and client ID, and have it send the Cognito access token (not the ID token) on API requests. Cognito continues to own registration, verification, login, password reset, and refresh. See [the frontend integration guide](./docs/authentication.md) for request examples and local test-token setup.

Apply the Phase 2 migration with `pnpm db:migrate:dev` in development or `pnpm db:migrate:deploy` in a deployment. Join-code lifetime is configured with `JOIN_CODE_TTL_DAYS` (1–365, default 30).

## Architecture

The `src/` layout separates routes, controllers, services, middleware, config, errors, types, and response helpers. Routes declare endpoints and middleware; controllers validate HTTP input and map service results to responses; services own database access and business rules. `prisma/schema.prisma` is the canonical model definition. Database relationships, integrity guarantees, and the Mermaid ER diagram are documented in [docs/database-schema.md](./docs/database-schema.md); the API is described in [docs/openapi.yaml](./docs/openapi.yaml). Roles belong to event memberships, never to the global user profile. Staff-facing guest and seating APIs are intentionally absent until published-plan and data-minimization rules can be enforced.
