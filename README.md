# Beauty Parlé

A full-stack beauty-commerce portfolio project built as a TypeScript monorepo.
The repository explores storefront and administration workflows, catalogue and
inventory, carts, orders, payment integrations, account and role management,
customer engagement, and experimental AI-assisted beauty experiences.

This is a portfolio project with real application code, not a certified
production-ready platform. The presence of a module or UI route does not
establish that every integration has been configured or verified live.

## Architecture

| Layer | Technologies and responsibilities |
|---|---|
| Web | Next.js, React, TypeScript, Tailwind CSS, localized routes |
| API | NestJS, TypeScript, REST controllers, JWT/passport authentication, WebSocket modules |
| Data | PostgreSQL and TypeORM entities/migrations |
| Background work | Redis-backed ephemeral state, Nest scheduled tasks (Bull dependencies declared; no active queue registrations verified) |
| Shared code | `packages/shared-types` workspace |
| Development | pnpm workspaces, Turborepo; Docker Compose for PostgreSQL, Redis, Prometheus and Grafana |

```text
Browser / Next.js UI
        |
        v
NestJS API -> PostgreSQL (application data)
        |
        +--> Redis (queues/cache)
        +--> Optional integration adapters (payments, email, AI)
```

Explore the code by starting in `apps/web/src/app` and
`apps/api/src/modules`. Representative modules include products,
inventory, cart, checkout, orders, payments, roles, audit, recommendations,
customer support and notifications. Some integrations require separately
configured services; do not activate them with real credentials just to
explore the repository.

## Local setup

1. Install Node 24 and use the pnpm version specified in `package.json`.
2. Install dependencies from the lockfile:

   ```sh
   pnpm install --frozen-lockfile
   ```

3. Use the committed `.env.example` as a list of configuration names.
   Supply your own values privately in ignored local environment files or
   the shell; the credential fields are intentionally blank. Choose unique
   randomly generated secrets. Use separate development services, not
   production databases, queue servers, accounts or keys.
4. For local Compose, supply `DB_PASSWORD` and
   `GRAFANA_ADMIN_PASSWORD` and start only the required development services.
   Configure either `DATABASE_URL` or the API's local DB fields and the
   local `REDIS_URL`. Set the frontend API URL for the local API.
   Review migrations, startup tasks and integrations before starting;
   the API contains database seeding and scheduled job modules.
5. After configuring the isolated development environment, use `pnpm dev`
   for the workspace. Do not point it at a production database.

## Verification and security

Independent isolated validation of the security-hardening branch (Node 24):
frozen dependency install, Nest API build, existing API controller unit
test, Next production build with a dummy loopback API URL, and credential
configuration tests completed successfully. No application server,
production database, payment, email or AI provider was exercised.
The subsequent OTP security changes were recompiled and tested against a
disposable local Redis process. Concurrent OTP issue, one-use verification,
attempt locking, partial-failure handling and unavailable-store boundaries
were checked using synthetic inputs, without a real email call. Frontend
build code was unchanged by these API/security changes. These are build and
limited test results, not blanket end-to-end certification.

```sh
pnpm --filter api run build
pnpm --filter api run test --runInBand
pnpm --filter web run build
node scripts/check-secret-hygiene.mjs
node --test scripts/secret-hygiene.test.mjs
```

Credential values belong in ignored local configuration or a deployment
secret store, never source, examples, badges or docs.
See [credential hygiene and historical exposure](docs/credential-hygiene.md)
for incident response, rotation and the limits of the PR scan. Removing
credentials from a current source tree does not revoke or invalidate
historical exposures. Do not merge or deploy a credential-related change
without reviewing affected integrations and validating the deployment.

## Next engineering priorities

- Expand automated tests from controller smoke tests to isolated integration
  and end-to-end coverage with synthetic accounts, fixtures and provider mocks.
- Verify queue failover, database migrations, access boundaries and webhook
  idempotency before making availability or payment-security promises.
- Document integration contracts, safe environment setup, and operational
  observability. Keep evidence separate from aspirations.
