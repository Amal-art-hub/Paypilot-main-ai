# ADR 001: Microservices in a Turborepo monorepo

- **Status:** Accepted
- **Date:** 2026-12-11

## Context

The project spec originally recommended a modular monolith. The course requirement is a monorepo (Turborepo/Nx) with clearly organized apps, services and shared code. The domain has clear boundaries: identity, workforce, payroll, AI audit.

## Options considered

| Option                            | Pros                                                                             | Cons                                                                |
| --------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Modular monolith                  | Simple deploy, no network calls, easy transactions                               | Harder to show service boundaries; AI workload scales with the API  |
| **4 services + gateway (chosen)** | Clear domain ownership, AI service scales independently, matches the course goal | Network calls, distributed data, more setup                         |
| 10 services (one per module)      | Maximum isolation                                                                | Far too much overhead for a small team; many services would be tiny |

## AI input

_Fill in: the prompt you used, what the AI recommended, and where you agreed or disagreed._

## Decision

Use **4 domain services + 1 API gateway** in one Turborepo monorepo, with shared code in `packages/`. Modules are grouped by domain (see `ARCHITECTURE.md`).

## Consequences

- Each service owns its own database; cross-service data goes through APIs or events.
- Shared types and Zod schemas live in `@paypilot/shared` to avoid duplication.
- Turborepo runs `dev`, `build`, `test` and `lint` across all packages with caching.
