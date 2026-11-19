# K-017 run note

**Written by the Kiro Crew coordinator agent itself, step by step. Not system telemetry, not a session export.**

## Before code (2026-11-19)
- Crew: Kiro Crew dashboard, agent `kirocrew`, coordinator role, one session. No sub-agents. No hooks exist.
- Base SHA `c57e9ed` (`feat/k-002-neon`, local-only; remote `98885cb`). Tree clean except untracked `docs/design/`.
- Gate: documents listed in `.kiro/specs/k017-ai-property-intake/design.md`; Just2Digi method read with `gh api repos/oikua66/just2digi/contents/docs/infrastructure/RESOURCE-CONNECTION-AND-OPERATIONS-METHOD.md` (blob `3d491a7`). Relevant points: no new bucket/identity, Kiro has its own S3 user and namespace `kiro-property-intelligence/*`, mocks and deploys are not live acceptance.
- No PDF parser in `node_modules`; decision: small built-in text-layer reader (no new dependency), scanned PDFs marked not analysed.
- AI: no agreed key, budget or transfer terms (O4) → OpenAI provider built and tested with a fake fetch only; live AI blocked.
- Plan: spec → intake (privacy, PDF, OpenAI, overview v0.2) → materials module + API + migration → report → page → UML → tests → evidence → commit.

## During implementation
(appended after each step)

### Step 2: intake (privacy, PDF, OpenAI provider, overview v0.2)
- New `modules/property-intake/privacy.ts`, `pdf-text.ts`, `openai.ts`; `types.ts` (AIFindings, AnalysisRecord, overview-v0.2, `AIAnalysisUnavailableError`); `service.ts`/`overview.ts` pass findings (edited with small node scripts); `MAX_SOURCES` 10 → 20.
- Problems found by tests: ToUnicode maps from pdfkit contain spaces inside hex (ligature "fi") → regex fixed; WinAnsi 0x80–0x9F (š, ž) decoded as Latin-1 → table added.
- Tests: `privacy.test.ts` 3, `pdf-text.test.ts` 3, `ai-provider.test.ts` 5 — pass (fake OpenAI endpoint, no network).

### Step 3: materials module, API, migration, storage key layout
- New `modules/materials/{pipeline,neon,http,index}.ts`, `api/materials.ts`, migration `20261119010000_case_materials_v0_1.sql` (**not applied**), pg-mem mirror tables.
- `evidence/storage.ts`: second explicit key layout `cases/<case>/materials/<id>.<ext>`; `NeonCaseRepository.appendOverview`.
- Test world (`tests/modules/account/world.ts`) gained the `/api/materials` route (node script edit).
- Problem found: the house sample has a prepared listing link → counted as not analysed/not sent; pipeline and expectations fixed.
- Tests: `tests/modules/materials/materials.http.test.ts` 8 — pass.

### Step 4: report
- `modules/report/build.ts`: AI risks/directions → `inferred` with "(AI)" titles; AI seller questions → `unknown` "Suggested question (AI), not asked yet". Nothing else changed.
- Test: `tests/modules/report/report-ai.test.ts` 1 — pass (HTML and PDF render).

### Step 5: page
- `modules/inspection-case/ui.ts`: materials view (text with role, file PDF/JPEG/PNG/WebP, link, sample sets, list with remove, privacy note, analyse, progress, honest errors), overview shows the analysis card (AI or rules, masked counts, not-sent items) and AI risks/questions/directions, "Add materials and analyse again", "Go to the inspection". Portfolio button opens the materials view; the old `newResearch` (fixture via `/api/case`) removed. RU/SR/EN only; Hebrew UI not built.
- K-016 page test updated to the new flow (samples now go through `/api/materials`).
- Test: `tests/modules/materials/ui.test.ts` 2 — pass (jsdom).

### Step 6: UML
- `component.puml`, `domain.puml` (case_materials, ai_analysis_runs `<<migration_pending>>`; overview v0.2), `sequence-intake-to-report.puml` step 0b; target `uml/v0.3/` ingestion `migration_pending`, privacy `implemented`, AI `off_by_default`. `npm run docs:uml` → ok.

### Step 7: checks
- `npx tsc --noEmit` → ok.
- `env -u K002_DATABASE_URL -u DATABASE_URL npm test` → first run 1 fail: K-009 test expected the old 10-source limit; limit raised to 20 on purpose (materials collected over time) → test updated. Final: exit 0; 242 tests, 235 pass, 0 fail, 7 skipped (live Neon).
- esbuild bundle of all 10 `api/*.ts` → ok.
- Where verified: everything offline. Fake OpenAI endpoint (not a real model), pg-mem (not Neon), in-memory object store (not OVH S3), jsdom (not a browser).

## After implementation
- Kiro Crew actually used: **YES** (this coordinator session; no sub-agents).
- Session evidence: **unavailable as export**; this agent-written note only.
- Evidence status: **INCOMPLETE**.
- Blocked / not executed: real AI calls (no agreed key, budget, transfer terms — O4), migrations K-006b/K-016/K-017 on Neon, live Neon and OVH S3 tests, push, deploy.
- Commit: `a4eed16` (local-only; 42 files, +1907 / −47). Recorded here in a follow-up evidence commit, because a commit cannot contain its own SHA.
