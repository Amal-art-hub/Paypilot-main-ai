# PayPilot – Architecture

AI-Powered Payroll Risk & Workforce Intelligence Platform, built as a **Turborepo monorepo** of Node.js/Express/TypeScript microservices with a React frontend.

## Repository layout

| Path                               | Type         | Responsibility                                                            |
| ---------------------------------- | ------------ | ------------------------------------------------------------------------- |
| `apps/web`                         | React + Vite | Frontend for all four roles                                               |
| `apps/api-gateway`                 | Express      | Single entry point. Verifies JWTs, routes requests to services            |
| `services/identity-service`        | Express      | Module 1: company registration, auth, JWT/refresh tokens, RBAC, tenants   |
| `services/workforce-service`       | Express      | Modules 2, 4, 5: employees, departments, attendance, leave                |
| `services/payroll-service`         | Express      | Modules 3, 6, 8: salary structures, payroll engine, approval & payment    |
| `services/ai-intelligence-service` | Express      | Modules 7, 10: payroll anomaly audit, AI explanations, copilot, analytics |
| `packages/shared`                  | Library      | Shared types, Zod schemas, error classes, logger                          |
| `packages/tsconfig`                | Config       | Shared `tsconfig.base.json`                                               |
| `packages/eslint-config`           | Config       | Shared ESLint rules                                                       |

## Ports

| Service                 | Port |
| ----------------------- | ---- |
| api-gateway             | 4000 |
| identity-service        | 4001 |
| workforce-service       | 4002 |
| payroll-service         | 4003 |
| ai-intelligence-service | 4004 |

## High-level design

```mermaid
flowchart LR
  web["apps/web (React)"] --> gw["api-gateway :4000"]
  gw --> id["identity-service :4001"]
  gw --> wf["workforce-service :4002"]
  gw --> pr["payroll-service :4003"]
  gw --> ai["ai-intelligence-service :4004"]
  pr -- "payroll.calculated (BullMQ)" --> ai
  id --- db1[("MongoDB: identity")]
  wf --- db2[("MongoDB: workforce")]
  pr --- db3[("MongoDB: payroll")]
  ai --- db4[("MongoDB: ai")]
  ai --> llm["LLM API"]
```

## Key principles

1. **Database per service.** A service never reads another service's collections; it calls that service's API.
2. **Multi-tenancy.** Every record has a `companyId`; it comes from the JWT, never from the request body.
3. **Gateway verifies, services authorize.** The gateway validates the JWT and forwards the user context. Each service enforces RBAC for its own routes.
4. **AI is advisory only.** The payroll engine is deterministic code. AI explains and flags; it never changes salaries or approves payroll.
5. **Async where it fits.** Payroll audit runs as a BullMQ job (Redis) after payroll calculation.
6. **Same internal layout in every service:** `routes → controllers → services → models`, with `app.ts` (Express app) separate from `server.ts` (listen) so Supertest can test the app without a port.

## Decisions

See [`docs/adr`](./adr) for architecture decision records.
