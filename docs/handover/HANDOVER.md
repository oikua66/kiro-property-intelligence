# Handover: Your Little Engineer

Status: K-043, 2026-11-28. For the next developer. Start with `docs/README.md` for the full document map.
This file describes the code at commit `b15fba6` (K-042) plus the K-043 documentation.

## 1. What is implemented
A web app for people who buy a house or a flat. No sign-up, five languages (ru, sr Latin and Cyrillic, en, he with
right-to-left). One flow of six steps:

| Step | What the buyer gets | Main code |
|---|---|---|
| 1 Card | listing-style card from the buyer's materials (link import, text, photos, PDFs) or from the fictional demo house | `modules/materials`, `modules/property-intake` |
| 2 Analysis | the Little Engineer's short talk: impression, good points, 3–5 doubts, what the specialists will need | `modules/property-intake/openai.ts` (`assess`) |
| 3 Preparation | preliminary report (screen), link/QR to continue on the phone | `modules/report`, `modules/inspection-case` (handoff) |
| 4 Inspection | checklist by sections with statuses and photos, seller questions with translation, free inspection with AI photo review | `modules/inspection-case/*` |
| 5 Specialists | three Kiro Custom Agents (moisture, energy efficiency, electrical) with deterministic MCP calculations and diagrams | `modules/specialists`, `services/kiro-runtime`, `mcp/engineering-calc`, `.kiro/agents` |
| 6 Final report | HTML and PDF: numbers, overall view, specialists, inspection, questions, unknowns, action plan, photos | `modules/report`, `modules/renderer` |

Also: public pages (Terms and Privacy as drafts, Business Model & Roadmap, Contact), the demo mode with one prepared
fictional house (`modules/demo`), guest limits, sign-in/portfolios/RLS implemented but **off** in the competition build.
Not implemented (roadmap, kept in the architecture): Agency Portal/B2B, report reuse/resale, delegates, M10, M11 legal
screening, M12 payments.

## 2. How it is built
- Vercel functions in `api/*.ts`; business logic in `modules/*`; the browser UI is server-rendered HTML with one inline
  script (`modules/inspection-case/ui.ts`).
- Neon PostgreSQL (cases, events, materials, evidence, questions, accounts); OVHcloud S3 private bucket for originals
  and photos; OpenAI API for all main AI calls; a separate Kiro Runtime service for the three specialists.
- Details: `TECHNICAL_REFERENCE.md` (API, data model, storage, AI calls, i18n, reports, demo, env vars, tests, debt) and
  `METHODOLOGY.md` (analysis, inspection, reports, specialists, formulas, prompts).
- Approved architecture: `docs/architecture/v0.3/` (rev2); implemented-state UML: `docs/architecture/uml/`.

## 3. Where the sources are

| Path | Content |
|---|---|
| `api/` | HTTP entry points (`case`, `materials`, `evidence`, `questions`, `report`, `account`, `inspect`; legacy `p0`, `search`, `inspection`) |
| `modules/` | product modules (see `modules/README.md` and `TECHNICAL_REFERENCE.md` §1.3) |
| `services/kiro-runtime/` | specialist Runtime (Docker) |
| `mcp/engineering-calc/` | MCP server and formulas |
| `.kiro/` | agents, prompts, skills, steering, specs, hooks, evidence |
| `contracts/` | versioned JSON schemas (M0 Property Record v0.1 etc.) |
| `infra/database/` | SQL migrations |
| `fixtures/` | fictional demo data and licensed photos |
| `tests/` | offline test suites |
| `scripts/` | dev server, live checks, UML check, translation check |

## 4. How to deploy
Full from-zero procedure, recovery, provider replacement and switching off competition parts:
`OPERATIONS_RUNBOOK.md`. Owner decisions and the freeze/split plans: `FREEZE_AND_SPLIT_PLAN.md`.

1. `npm install` (Node 24 used locally; Vercel uses the project's Node setting).
2. Vercel project linked to the repository, branch `main`, build command from `package.json` `vercel-build`
   (= `npm test` with an empty environment; a failing test blocks the deploy).
3. Environment variables in Vercel (names and purpose: `TECHNICAL_REFERENCE.md` §11.5). Minimum for the product:
   `DATABASE_URL`, `CASE_API_TOKEN`, `OPENAI_API_KEY`, `EVIDENCE_STORAGE=ovh-s3` with `S3_*`; specialists:
   `KIRO_RUNTIME_URL`, `KIRO_RUNTIME_SECRET`; demo: `DEMO_MODE_ENABLED` (default on).
   `.env.example` is incomplete (lists legacy names only) — use §11.5.
4. Database: apply `infra/database/` migrations in order (see `TECHNICAL_REFERENCE.md` §3.1; `scripts/neon-*.ts`).
5. Runtime: `services/kiro-runtime/README.md` (Coolify, `/data` volume, `kiro-cli login`, `/health`, `/ready`).
6. Rule of this repository: Production is the only environment; Production migrations and secrets only by the owner
   (`.kiro/steering/change-authority.md`).

## 5. How to check it works
- Offline: `npm test` (typecheck, docs/UML drift, all suites; no secrets, no network).
- Runtime: `GET https://kiro-runtime.just2digi.app/health` → `{"ok":true}`, `/ready` → `{"ready":true}`;
  `node scripts/runtime-smoke.mjs <url>` with the secret in the environment.
- Product: the competition scenario in `COMPETITION_RELEASE.md` §5 on https://property.just2digi.app (costs AI calls
  and Kiro credits; use «Continue» to look at an existing case without new analysis).
- Live scripts (`scripts/live-*.ts`) exist for development checks; they call real services.

## 6. External services required

| Service | Used for | Without it |
|---|---|---|
| Vercel | hosting, functions | nothing works |
| Neon PostgreSQL (+ Neon Auth when sign-in is on) | all data | nothing works |
| OVHcloud S3 (any S3-compatible) | originals, photos | uploads and photos fail |
| OpenAI API | card, talk, preliminary draft, photo review, translation, language guard | AI steps answer "unavailable" |
| Kiro account + VPS Runtime | the three specialists | app works, no specialists shown |
| Domain `property.just2digi.app` | public address | old Vercel alias still works |

## 7. Open questions and known gaps
1. **Licence**: MIT (`LICENSE`), approved by the OWNER in K-046; `THIRD-PARTY-NOTICES.md` added.
2. **Repository visibility**: private; Kiroween requires a public repo (owner decision).
3. **Kiro Runtime in Production** contradicts v0.3 03 ("Kiro only in development") and `.kiro/steering/specialist-calls.md`
   rule 5 (needs an owner-approved solution). Owner decision of 2026-11-24 recorded in `KIRO_RUNTIME_DECISION.md`;
   not yet in `docs/architecture/v0.3/APPROVAL.md`.
4. Kiro terms: for the competition, Devpost confirmed in writing (2026-11-27) that server-side use of Kiro CLI is allowed (`KIRO_RUNTIME_DECISION.md` §2); commercial use is not covered (`THIRD_PARTY_LICENCES.md` B.1).
5. Legal O6/O7 (controller, regions, DPA, retention) open; Terms and Privacy are drafts, not reviewed by a lawyer.
6. Demo photo h5 is CC BY-SA 4.0 (stated in `THIRD-PARTY-NOTICES.md`); credits for h1/h6 are in the notices, not on screen.
7. Build log has no sections for K-023 … K-029 (work is in the Git history: commit messages `K-023` … `K-029`); no Kiro
   spec folders after K-022. Historical records are not rewritten.
8. Technical debt: `TECHNICAL_REFERENCE.md` §13 (28 items, e.g. legacy public endpoints `api/p0.ts`/`api/search.ts`,
   outdated comments, in-memory limits, `ui.ts` size, no `maxDuration` for `api/evidence.ts`).
9. Differences between code and documents: `TECHNICAL_REFERENCE.md` §13.5 (14 rows) and `docs/architecture/uml/README.md`.
10. `docs/design/` (Claude design package) is ignored by Git; the 6 original character SVGs are in `docs/assets/characters/` (K-045).
11. Legacy routes `/api/p0` and `/api/search` answer 410 since K-045; the old env vars still exist in Production until the owner removes them (`FREEZE_AND_SPLIT_PLAN.md`).

## 8. Decisions that need the owner
| # | Decision | Options |
|---|---|---|
| 1 | Licence | MIT (simplest, permissive); Apache-2.0 (permissive + patent grant); a source-available licence (e.g. PolyForm Noncommercial) if commercial reuse must stay closed — check that Kiroween accepts it (rules require an open-source licence, verify in the Official Rules) |
| 2 | Make the repository public | after 1, 3, 4 |
| 3 | Commit e-mail in history | keep, or publish a fresh squashed repo (no history rewrite in this repo without the owner) |
| 4 | Evidence screenshots | skim `.kiro/evidence/runs/*/` images; keep or remove |
| 5 | `docs/design/` | commit only character SVGs / whole package / keep private |
| 6 | Kiro Runtime approval | record in APPROVAL.md or accept as difference |
| 7 | Tag `kiroween-2026-final` | create after reading the documents (`COMPETITION_RELEASE.md` §6) |
| 8 | Commercial fork | separate order (`COMMERCIAL_FORK_PLAN.md`) |
| 9 | Small safe fixes (need a code/config task) | `!.env.example` in `.gitignore`; local font path in `fixtures/intake/demo-house/make-docs.mjs`; complete `.env.example`; replace h5 photo |

## 9. How to continue commercially
1. Freeze and tag this repository (`COMPETITION_RELEASE.md`).
2. Fork into a private repository with its own services (`COMMERCIAL_FORK_PLAN.md`).
3. Replace the Kiro Runtime by an independent runtime (`COMMERCIAL_RUNTIME_MIGRATION.md`), keeping prompts, tools and
   calculations unchanged and checking them with the demo-house regression set.
4. Switch the demo off, close the legal items, then build the commercial roadmap (`/business` page, v0.3 01).
