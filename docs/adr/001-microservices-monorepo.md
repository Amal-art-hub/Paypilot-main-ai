# ADR 001: Microservices in a Turborepo monorepo

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The initial project specification recommended a modular monolith. The Week 1 engineering goal requires a monorepo (Turborepo or Nx) with clearly separated applications, services, and shared libraries, while the domain naturally splits into four bounded contexts: identity, workforce, payroll, and AI auditing.

## Options Considered

| Option                                       | Pros                                                                                       | Cons                                                                                                |
| -------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| Modular monolith                             | Single deploy, in-process calls, simpler transactions                                      | Harder to demonstrate independent service boundaries and AI scaling                                 |
| **4 domain services + API gateway (chosen)** | Clear domain ownership, independent scaling for AI workloads, satisfies monorepo structure | Requires cross-service HTTP/JWT verification and per-service configuration                          |
| 10 microservices (1 per module)              | Maximum theoretical isolation                                                              | Severe operational overhead for a single developer; several services would be trivial CRUD wrappers |

## AI Input & Critical Validation

- **Prompt used:** _"Should PayPilot use a modular monolith, 10 microservices (one per module), or 4–5 domain microservices inside a Turborepo monorepo? Compare trade-offs for a MERN + TypeScript project."_
- **What AI suggested:** Grouping the 10 modules into 4 domain services (`identity`, `workforce`, `payroll`, `ai-intelligence`) behind `api-gateway`, sharing types/Zod schemas via `@paypilot/shared`, and using BullMQ/Redis (rather than Kafka) for async payroll audit jobs.
- **Where I validated & pushed back:**
  - Rejected splitting into 10 services as unnecessary over-engineering.
  - Rejected Kafka for async audit events as too heavy for MVP; BullMQ + Redis fits the stack.
  - Added `services/*` explicitly to root `workspaces` after catching that the initial starter `package.json` only included `apps/*` and `packages/*`.

## Decision

Use **4 domain services + 1 API gateway** inside one Turborepo monorepo, with shared contracts in `packages/shared`, shared TypeScript config in `packages/tsconfig`, and shared lint rules in `packages/eslint-config`.

## Consequences

- Each service owns its own MongoDB database (`paypilot_identity`, `paypilot_workforce`, `paypilot_payroll`) and shares no collections.
- Cross-service identity uses stateless JWTs signed with a shared secret and verified by RBAC middleware.
- Turborepo caches `build`, `lint`, and `check-types` tasks across all packages, while `scripts/new-service.mjs` automates adding new services.
