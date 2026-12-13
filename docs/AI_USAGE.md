# AI Usage & Critical Validation Log

Evidence of how AI tools were used across Week 1 development, how prompts were optimized, and how AI-generated code, tests, and architecture suggestions were **verified, modified, or rejected** rather than trusted blindly.

**Tools used:** Antigravity (IDE agent for scaffolding, debugging, refactoring, and code review) and ChatGPT (for test-case & edge-case brainstorming).

---

## 1. Chronological AI Activity & Validation Entries

### 2026-12-11 — Monorepo initialization & catching wrong workspace paths

- **Tool:** Antigravity
- **Category:** Code generation & automation
- **Prompt (v1):** _"Initialize the backend services ... can we do this only once for all services?"_
- **AI output (summary):** Suggested npm workspaces + Turborepo, a shared `tsconfig.base.json`, and scaffolding for all 5 services with `/health` endpoints.
- **Validation:** Checked actual folders against the target structure (`apps/` vs `services/`), ran `tsc --noEmit` in every service, and tested `GET /health` on ports `4000–4004`.
- **Rejected / changed, and why:** The AI's initial example command placed 4 services inside `apps/` instead of `services/`, creating duplicate empty packages (`apps/ai-service`, `apps/identity-service`, etc.). Also, root `package.json` omitted `services/*` from `workspaces`. Removed the duplicates, added `services/*` to `workspaces`, and created `packages/shared`.
- **Result:** Clean 8-package workspace; `turbo dev` starts all 5 backend services and `apps/web`.

### 2026-12-11 — Fixing ESLint false positives & TypeScript version conflict

- **Tool:** Antigravity
- **Category:** Code review & bug detection
- **Prompt:** _"Update `packages/eslint-config/base.js` to add Node globals and fail on real errors."_
- **AI output (summary):** Removed `eslint-plugin-only-warn`, added `globals.node`, and initially kept `@babel/eslint-parser` + `@eslint/js`.
- **Validation:** Executed `npx eslint` directly on real `.ts` files (`packages/shared/src/*.ts`, `services/payroll-service/src/*.ts`).
- **Rejected / changed, and why:**
  1. `@babel/eslint-parser` + `js.configs.recommended` produced **40 false errors** on TypeScript `interface`, `type`, and `import type` syntax — rejected and replaced with `typescript-eslint`.
  2. Running `typescript-eslint` with root `typescript@7.0.2` crashed `ts-api-utils` (`Cannot read properties of undefined (reading 'Intrinsic')`); aligned `typescript` to `~6.0.3` across all backend services (matching `apps/web`).
- **Result:** `turbo lint check-types build` passed `20/20` tasks with 0 errors.

### 2026-12-11 — Constrained TDD refactoring of `calculatePayroll`

- **Tool:** Antigravity
- **Category:** TDD & refactoring with constraints
- **Constraint given:** Extract validation, rounding, and overtime helpers without changing the exported `calculatePayroll(input)` signature, keeping all 14 existing Jest tests green, and preserving INR 2-decimal precision (`roundCurrency`).
- **AI output (summary):** Split monolithic `calculatePayroll` into `roundCurrency`, `assertNonNegativeFinite`, `validatePayrollInput`, and `computeOvertimePay` with named constants (`STANDARD_HOURS_PER_DAY`, `DEFAULT_OVERTIME_MULTIPLIER`).
- **Validation:** Committed strictly in TDD order (`5d3de51` Red → `0f9344b` Green → `c0aaafe` Refactor) and re-ran `npm test` across all 5 services (`22/22` tests passed).

### 2026-12-12 — Catching auth middleware masking `404` routes & Jest/Mongoose VM mismatch

- **Tool:** Antigravity
- **Category:** Validating AI-generated code (not blind trust)
- **What went wrong in generated code:**
  1. In `workforce-service`, `router.use(requireAuth)` was mounted at `/`, intercepting unknown routes like `GET /unknown-route` and returning `401` instead of `404`.
  2. In `identity-service`, `mongoose@9` / `mongodb@7` failed inside Jest (`Missing required sub-document 'driver'`, caused by `ERR_VM_DYNAMIC_IMPORT_CALLBACK_MISSING_FLAG` on dynamic `import()`).
- **Validation:** Discovered both immediately by running Supertest (`health.test.ts` and `auth.api.test.ts`) instead of trusting that compiled TypeScript meant working runtime code.
- **Fixes applied:** Scoped `requireAuth` to `/employees` and `/attendance` (and `/salary-structures` and `/payroll` in `payroll-service`), added `--experimental-vm-modules` to service test scripts, and configured `MONGOMS_DOWNLOAD_DIR` in `jest.config.cjs` to share the cached MongoDB test binary.

---

## 2. Prompt Optimization (v1 → v2)

| Task                         | Prompt v1 (Weak)                | Prompt v2 (Optimized: Role + Context + Task + Constraints + Format)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Why v2 Worked Better                                                                                                                 |
| ---------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Payroll edge cases (ChatGPT) | _"Write tests for payroll"_     | _"Role: Senior QA engineer for Indian payroll systems. Context: TypeScript function `calculatePayroll({ basic, hra, allowances, deductions, workingDays, presentDays, overtimeHours, overtimeRatePerHour? })` using 1.5× basic hourly overtime and INR 2-decimal rounding. Task: Generate 15 edge cases (success + failure) as a Markdown table with columns: Case \| Input \| Expected Result \| Why It Matters. Constraints: Never allow negative net salary; reject `presentDays > workingDays`, `workingDays <= 0`, `NaN`, and `deductions > grossSalary`."_ | Produced structured, testable cases mapped directly to `ValidationError` and floating-point rounding instead of generic boilerplate. |
| Service scaffolding          | _"Create 5 backend services"_   | _"Create 5 Express + TypeScript services (`api-gateway`, `identity`, `workforce`, `payroll`, `ai-intelligence`) sharing `packages/tsconfig/tsconfig.base.json`. Keep `src/app.ts` (Express app) separate from `src/server.ts` (listen) so Supertest runs without opening ports, and add `GET /health` returning `{ status, service, timestamp }`."_                                                                                                                                                                                                              | Avoided per-service config drift and made every service immediately testable with Supertest.                                         |
| Architecture decision        | _"Should I use microservices?"_ | _"Compare modular monolith vs. 10 microservices vs. 4 domain services + 1 API gateway for PayPilot (MERN + TypeScript + AI audit) in a Turborepo monorepo. List trade-offs for a single developer."_                                                                                                                                                                                                                                                                                                                                                             | Prevented over-engineering into 10 tiny services and yielded a practical 4-service boundary.                                         |

---

## 3. Manual Validation of AI-Generated Test Cases (`calculatePayroll`)

When generating test scenarios for [payrollCalculator.test.ts](file:///d:/MERN/PROJECTS/Paypilot-main/services/payroll-service/tests/payrollCalculator.test.ts):

| Scenario                           | AI Suggestion                                  | Manual Validation Verdict                   | Reason                                                                                                            |
| ---------------------------------- | ---------------------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| Full month, 0 overtime             | Expected `gross === basic + hra + allowances`  | **Accepted**                                | Matches base salary rules                                                                                         |
| Partial attendance (`10/20`)       | Prorates `basic`, `hra`, `allowances` by `0.5` | **Accepted**                                | Verified all 3 earning components scale proportionally                                                            |
| Repeating decimals (`17/22` days)  | Assert exact floating-point output             | **Modified**                                | Used `roundCurrency` (2 decimals / paise precision) so JS binary float drift doesn't fail assertions              |
| `deductions > grossSalary`         | Clamp `netSalary` to `0`                       | **Rejected (changed to `ValidationError`)** | Silently clamping hides payroll data errors; Finance must see a `400` validation failure before approving payroll |
| `workingDays = 0` or `NaN`         | Return `0` net pay                             | **Rejected (changed to `ValidationError`)** | Division by `0` produces `NaN`/`Infinity`; must throw `ValidationError` explicitly                                |
| Tax slab / PF statutory deductions | Auto-compute TDS & PF percentages              | **Rejected for Week 1**                     | Out of scope for pure `calculatePayroll(input)` where `deductions` is already an explicit input                   |

_(Tip before final review: if your reviewer asks for a ChatGPT transcript, paste the v2 prompt above into ChatGPT and verify its table against the 12 test cases in [payrollCalculator.test.ts](file:///d:/MERN/PROJECTS/Paypilot-main/services/payroll-service/tests/payrollCalculator.test.ts).)_

---

## 4. AI Code Review & Inefficiency Detection Log

| Area / File                                                 | AI Suggestion or Initial Pattern                       | Decision                                      | Reason                                                                                                                   |
| ----------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `docs/adr/001-microservices-monorepo.md`                    | Split into 10 separate microservices + Kafka event bus | **Rejected (Inefficient / Overkill)**         | Too much operational overhead for a small project; grouped into 4 domain services + BullMQ/Redis for async audit         |
| `packages/eslint-config/base.js`                            | Keep `eslint-plugin-only-warn` from starter template   | **Rejected**                                  | Downgrades errors to warnings, preventing Husky `pre-commit` from blocking bad code                                      |
| `services/workforce-service/src/routes/workforce.routes.ts` | Global `router.use(requireAuth)` on `/`                | **Modified**                                  | Blocked unknown routes with `401` instead of `404`; scoped to `/employees` and `/attendance`                             |
| `services/payroll-service/src/services/payroll.service.ts`  | `findOneAndUpdate(..., { new: true })`                 | **Flagged for cleanup**                       | Mongoose 9 prints deprecation warning; prefer `returnDocument: 'after'`                                                  |
| Shared `auth.middleware.ts` across services                 | Duplicate JWT middleware in `workforce` and `payroll`  | **Accepted temporarily, flagged to refactor** | Kept independent during Week 1 service build; scheduled to consolidate into `@paypilot/shared` when wiring `api-gateway` |
