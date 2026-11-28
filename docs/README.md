# Documentation index: Your Little Engineer

K-043, 2026-11-28. One entry point for all project documents. Nothing listed here as history was deleted.

## 1. Sources of truth

| Question | Source of truth |
|---|---|
| What is implemented, how it behaves | **the code** at the competition commit; described in `docs/handover/TECHNICAL_REFERENCE.md` and `METHODOLOGY.md` |
| What is intended / allowed | approved architecture **v0.3 rev2** (`docs/architecture/v0.3/`) and owner decisions Q1–Q8, R1–R9 (`docs/architecture/v0.3/APPROVAL.md`) |
| Rules for every development task | `.kiro/steering/*.md` |
| What was done, when, how verified | `.kiro/evidence/build-log.md`, `.kiro/evidence/runs/*/`, Git history |
| Data contracts between modules | `contracts/*.schema.json` (M0 Property Record v0.1 is frozen) |
| Competition eligibility | the official Kiroween 2026 rules (owner checks them; see `docs/kiroween/SUBMISSION-CHECKLIST.md`) |
Where code and approved documents differ, the difference is listed (`TECHNICAL_REFERENCE.md` §13.5,
`docs/architecture/uml/README.md`), not silently fixed in either.

## 2. Reading order for a new developer
1. `README.md` (root): what the product is, how to run the tests.
2. `docs/handover/HANDOVER.md`: what is built, how to deploy and check it, open questions.
3. `docs/architecture/README.md` → `docs/architecture/v0.3/README.md`, `01`–`10`, `APPROVAL.md`.
4. `docs/handover/TECHNICAL_REFERENCE.md`: API, data model, storage, AI calls, languages, reports, demo, configuration.
5. `docs/handover/METHODOLOGY.md`: analysis, inspection, reports, specialists, formulas, prompts.
6. `docs/handover/KIRO_USAGE.md` and `.kiro/` (steering first).
7. `docs/architecture/uml/README.md` and the `.puml` files.
8. For the business side: `docs/handover/COMMERCIAL_RUNTIME_MIGRATION.md`, `COMMERCIAL_FORK_PLAN.md`.

## 3. Current documents

### 3.1 Handover (K-043)
| Document | Purpose |
|---|---|
| [handover/HANDOVER.md](handover/HANDOVER.md) | single handover document: implemented scope, structure, sources, deploy, checks, services, open questions, owner decisions |
| [handover/TECHNICAL_REFERENCE.md](handover/TECHNICAL_REFERENCE.md) | repository map, API specification, data model and events, materials and storage, AI call sites and prompts, translation/RTL, UI flow, reports HTML/PDF, demo mode (switch and removal), specialists integration, infrastructure and env vars, tests, technical debt, code-vs-document differences |
| [handover/METHODOLOGY.md](handover/METHODOLOGY.md) | evidence statuses, preliminary analysis, inspection, seller questions, photo analysis, preliminary and final reports, specialist rules, all engineering formulas with units, parameters and limits, AI prompt/schema table |
| [handover/KIRO_USAGE.md](handover/KIRO_USAGE.md) | actual use of Specs, Steering, Hooks, Skills, Kiro CLI, Custom Agents, MCP, Power, Kiro Crew, Kiro Runtime; development vs runtime dependencies |
| [handover/COMMERCIAL_RUNTIME_MIGRATION.md](handover/COMMERCIAL_RUNTIME_MIGRATION.md) | every Kiro dependency with contract, replacement, risk, check; independent AI runtime design; staged plan; demo-house regression tests |
| [handover/COMPETITION_RELEASE.md](handover/COMPETITION_RELEASE.md) | frozen version: SHA, deployment ID, URL, infrastructure, versions, demo state, scenario, freeze and tag procedure |
| [handover/COMMERCIAL_FORK_PLAN.md](handover/COMMERCIAL_FORK_PLAN.md) | how to create the private `your-little-engineer` repository with separate services |
| [handover/FREEZE_AND_SPLIT_PLAN.md](handover/FREEZE_AND_SPLIT_PLAN.md) | K-044: nine owner decisions, freeze plan, split plan, owner actions, risks to links and infrastructure |
| [handover/OPERATIONS_RUNBOOK.md](handover/OPERATIONS_RUNBOOK.md) | deploy from zero, infrastructure configuration, AI provider replacement, recovery, tests, switching off competition components, work without Kiro Crew |
| [handover/KIRO_RUNTIME_DECISION.md](handover/KIRO_RUNTIME_DECISION.md) | owner decision on the Kiro Runtime and the Devpost written confirmation (K-045, K-046) |
| [`../LICENSE`](../LICENSE), [`../THIRD-PARTY-NOTICES.md`](../THIRD-PARTY-NOTICES.md) | MIT licence (approved, K-046); third-party licences, photo credits, fonts |
| [handover/MATERIALS_ARCHIVE.md](handover/MATERIALS_ARCHIVE.md) | where the video, subtitles, voiceover, screenshots, SVGs, report examples and recordings are stored |
| [handover/REPO_PUBLIC_READINESS.md](handover/REPO_PUBLIC_READINESS.md) | audit of the whole Git history and tree for secrets, personal data, private links, licences |
| [handover/THIRD_PARTY_LICENCES.md](handover/THIRD_PARTY_LICENCES.md) | licences of dependencies and demo photos, service terms (Kiro, Vercel, Neon, AI providers, gateways), runtime comparison |

### 3.2 Architecture and design (approved, in force)
| Document | Purpose |
|---|---|
| [architecture/README.md](architecture/README.md) | architecture entry point, versions, read order |
| [architecture/v0.3/](architecture/v0.3/MANIFEST.md) `01`–`10`, `APPROVAL.md`, `MANIFEST.md` | product and scope, hackathon compliance, architecture, design brief, execution, legal and privacy, evidence standard, change control, traceability, glossary and module map |
| [architecture/uml/README.md](architecture/uml/README.md) + `component.puml`, `domain.puml`, `sequence-intake-to-report.puml`, `state-case.puml`, `state-evidence.puml` | implemented-state UML (checked against code by `npm run docs:uml`) |
| [architecture/uml/v0.3/](architecture/uml/v0.3/README.md) | target UML of v0.3 (`<<planned>>`/`<<roadmap>>` where not built) |
| [architecture/DEVELOPMENT_PIPELINE.md](architecture/DEVELOPMENT_PIPELINE.md) | task pipeline, conformity gate, delivery rules |
| [architecture/INTEGRATION_READINESS.md](architecture/INTEGRATION_READINESS.md) | live integration steps and approvals |
| [content/YLE-K040-public-content.md](content/YLE-K040-public-content.md) | source of the home page and public pages (Terms, Privacy drafts, Business, Contact) |
| `contracts/*.schema.json` | M0 Property Record v0.1, search candidate, normalization result |

### 3.3 Kiro and competition
| Document | Purpose |
|---|---|
| `.kiro/steering/*.md` | 12 permanent rules (architecture, change authority, contracts, pipeline, evidence, privacy, safety, multilingual, character, methodology, specialist calls, UX flow) |
| `.kiro/specs/*/` | 20 task specs (K-009 … K-022, M1, M2, M3, M5, M9, P0) |
| `.kiro/agents/*.json`, `.kiro/agents/prompts/*.md` | the three specialist agents; `.kiro/agents/{coordinator,scout,normalizer,verifier,inspector}.md` are development role notes (v0.3 03), not Kiro agent configs |
| `.kiro/skills/*/SKILL.md`, `.kiro/hooks/`, `powers/little-engineer/` | skills, hooks, power |
| `.kiro/evidence/build-log.md`, `.kiro/evidence/runs/` | development log and run notes |
| [kiroween/SUBMISSION-CHECKLIST.md](kiroween/SUBMISSION-CHECKLIST.md) | rules, judging, prizes, risks (2026-11-25) |
| [kiroween/DEMO-SCRIPT.md](kiroween/DEMO-SCRIPT.md) | earlier demo script (the final video follows the MASTER package, see `MATERIALS_ARCHIVE.md`) |
| [kiroween/KIRO-CREW-FIELD-REPORT.md](kiroween/KIRO-CREW-FIELD-REPORT.md) | Crew failures and corrections (KCF-001 … KCF-003) |

### 3.4 Module and service notes
`modules/README.md`, `apps/README.md`, `infra/README.md`, `services/kiro-runtime/README.md`, `public/fonts/README.md`,
`fixtures/intake/demo-house/LICENSES.md`, `fixtures/intake/demo-photos/LICENSES.md`.

## 4. Superseded and historical documents (kept, not a requirement source)
| Document | Status | Replaced by |
|---|---|---|
| `docs/architecture.md` | P0 plan of 2026-11-03, does not describe the product | v0.3 rev2 + handover documents |
| `docs/architecture/v0.2/` | archived (2026-11-18 … 19) | v0.3 |
| `docs/architecture/v0.3-rev1/` | history (2026-11-19 … 21) | v0.3 rev2 |
| `docs/architecture/v0.3-proposed/` (+ `rev0-owner/`) | history | v0.3 rev2 |
| `docs/architecture/k013/`, `k014/` | review and reconciliation history | v0.3 rev2 |
| `docs/architecture/uml/proposed-v0.3/` | drafts | `uml/v0.3/` |
| `.kiro/specs/m1-search`, `m2-normalizer`, `p0-end-to-end` and the legacy part of `m3-storage`, `m5-field-inspection` | early P0 modules; code kept (`api/p0.ts`, `api/search.ts`, `api/inspection.ts`) but not part of the product flow | product flow of K-017 … K-042 |
| Root `README.md` sections "Core principles", "P0 flow" | original plan text, marked as history | `docs/handover/HANDOVER.md` |
| Kiro Runtime statements "Kiro only in development" (v0.3 03, `DEVELOPMENT_PIPELINE.md`) | differ from the code (Runtime is used) | owner decision pending (`HANDOVER.md` §7.3) |

## 5. Not in Git
Video, voiceover, raw recordings and report examples: `.local-evidence/kiroween-2026-materials/` (ignored by Git), see
`handover/MATERIALS_ARCHIVE.md`. The Claude design package `docs/design/` is ignored by Git; its 6 character SVGs are in `docs/assets/characters/`.
