# PayPilot — AI-Powered Payroll Risk & Workforce Intelligence Platform

A Turborepo monorepo of Node.js, Express, and TypeScript microservices for company multi-tenancy, workforce management, deterministic payroll calculation, and AI-assisted payroll auditing.

## Repository Layout

| Path                               | Purpose                                                          | Port   |
| ---------------------------------- | ---------------------------------------------------------------- | ------ |
| `apps/web`                         | React + Vite frontend                                            | `5173` |
| `apps/api-gateway`                 | Single HTTP entry point & health check                           | `4000` |
| `services/identity-service`        | Company registration, login, JWT issuance, RBAC                  | `4001` |
| `services/workforce-service`       | Employee directory and monthly attendance tracking               | `4002` |
| `services/payroll-service`         | Salary structures, `calculatePayroll` engine, payroll generation | `4003` |
| `services/ai-intelligence-service` | AI anomaly audit & copilot (scaffolded)                          | `4004` |
| `packages/shared`                  | Shared roles, error classes, Zod schemas, JSON logger            | —      |
| `packages/tsconfig`                | Shared `tsconfig.base.json`                                      | —      |
| `packages/eslint-config`           | Shared ESLint v10 + `typescript-eslint` config                   | —      |
| `tests/integration`                | Cross-service end-to-end integration tests                       | —      |
| `scripts/new-service.mjs`          | CLI generator to scaffold new microservices                      | —      |

See [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/adr/001-microservices-monorepo.md](./docs/adr/001-microservices-monorepo.md), and [docs/AI_USAGE.md](./docs/AI_USAGE.md).

## Getting Started

```powershell
npm install
npm run build -w packages/shared
```

### Run all services and frontend in development

```powershell
npm run dev
```

### Run checks & tests

```powershell
# Unit & Supertest API tests across all 5 services
npm test

# Cross-service integration test (Register → Login → Employee → Attendance → Salary → Payroll)
npm run test:integration

# Lint, type-check, and build via Turborepo
npm run lint
npm run check-types
npm run build
```

### Scaffold a new microservice

```powershell
node scripts/new-service.mjs <service-name> <port>
```
