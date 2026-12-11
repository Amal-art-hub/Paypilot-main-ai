# AI Usage Log

Evidence of how AI tools were used during development, and how every output was **validated before use**.

Tools used: Antigravity, ChatGPT, Cursor, Codex _(remove any you don't use)_.

---

## Entry template

Copy this block for each entry.

```md
### <date> – <short title>

- **Tool:**
- **Category:** code generation | test cases | edge cases | architecture | code review | refactoring | prompt optimization | automation
- **Prompt (v1):**
- **Prompt (v2, optimized):** _(if improved)_
- **AI output (summary):**
- **Validation:** how I checked it (ran tests, read the code, compared with docs...)
- **Accepted:**
- **Rejected / changed, and why:**
- **Result:**
```

---

## Entries

### 2026-12-11 – Monorepo setup with Antigravity

- **Tool:** Antigravity
- **Category:** code generation / automation
- **Prompt:** "Initialize the backend services ... can we do this only once for all services?"
- **AI output (summary):** Suggested npm workspaces + Turborepo, a shared `tsconfig.base.json`, and a script that generated the same layout and `/health` endpoint for all 5 services.
- **Validation:** Ran `tsc --noEmit` in every service; started all 5 and called `GET /health` on ports 4000–4004.
- **Rejected / changed, and why:** The AI's first example command used `apps/...` paths for the services, which created 4 duplicate folders in `apps/`. I caught this when comparing against the target structure, and the duplicates were deleted. **Lesson:** check AI-suggested paths against the agreed structure before running them.
- **Result:** All 5 services run with the same structure.

---

## Prompt optimization examples

| Version | Prompt                                                                                                                                                                                    | Problem / improvement                   |
| ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| v1      | "Write tests for payroll"                                                                                                                                                                 | Too vague: generic tests, no edge cases |
| v2      | "Role: senior QA for payroll. Context: `calculatePayroll(input)` rules... Task: 15 edge cases as a table (case, input, expected, why). Constraints: INR, 2 decimals, net never negative." | Specific, checkable output              |

## AI code review log

| File | AI suggestion | Decision                      | Reason |
| ---- | ------------- | ----------------------------- | ------ |
|      |               | Applied / Rejected / Modified |        |
