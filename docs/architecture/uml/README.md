# UML baseline — Your Little Engineer

Baseline: code at `1144c28` (K-002…K-010) on `feat/k-002-neon`, checked against the approved architecture package v0.2 (2026-11-18).
**Code is the reference for what is implemented. The architecture package is the authority for what is intended.**
Differences are listed below, not silently resolved.

| Diagram | File | Shows |
|---|---|---|
| Components | [component.puml](component.puml) | page, API endpoints, modules, ports, Neon, OVH S3, AI/translation providers, planned services |
| Domain model | [domain.puml](domain.puml) | every table in `infra/database/neon/*.sql`, value objects (FreeOverview, Claim, ReportSnapshot), planned entities |
| Sequence | [sequence-intake-to-report.puml](sequence-intake-to-report.puml) | intake → free overview → inspection → protocol/PDF |
| States | [state-case.puml](state-case.puml) | case, session, checklist item, seller question |
| States | [state-evidence.puml](state-evidence.puml) | photo evidence incl. compensation and `sweep()` |

Since K-018 (2026-11-21) the architecture in force is **v0.3 rev2 (APPROVED)**, before that v0.3 rev1 (K-015); its target diagrams are in [v0.3/README.md](v0.3/README.md). This folder stays the implemented state of the code; the differences table below was made against v0.2 (archived) and is kept as history; new differences are shown by stereotypes in the target diagrams.
K-013/K-014 drafts (history): [proposed-v0.3/README.md](proposed-v0.3/README.md). Entry point for all architecture docs: [../README.md](../README.md).

## Stereotypes (implemented vs planned)
| Stereotype | Meaning |
|---|---|
| `<<implemented>>` | code + offline tests in this branch |
| `<<partial>>` | works without the provider part; provider needs owner config |
| `<<off_by_default>>` | code exists, disabled until configured |
| `<<untested_live>>` | code + mocked tests, never run against the real service |
| `<<migration_pending>>` | code exists, its migration is not applied to Neon development |
| `<<schema_only>>` | table exists in migrations, no code uses it |
| `<<value>>` | value object (JSON), not its own table |
| `<<legacy>>` | earlier P0/M-modules kept working, not on the main path |
| `<<planned>>` / `<<roadmap>>` | no code yet (architecture v0.2) |

## Validation
`npm run docs:uml` runs [`scripts/uml-check.ts`](../../../scripts/uml-check.ts) (also part of `npm test`):
- structural lint: one `@startuml`/`@enduml`, balanced braces and quotes, closed `note`/`legend`/`alt`/`group` blocks, known stereotypes only;
- every `/api/*` named exists and every `api/*.ts` is drawn; every `modules/*` folder is drawn;
- every migration table appears once as `table: <name>` in `domain.puml`, and nothing else is claimed as a table;
- `' enum-check: table.column` lines: each value of the latest SQL `CHECK` is a state in the diagram.

**Limitation:** full PlantUML parsing/rendering needs Java and `plantuml.jar`; this Mac has no Java runtime, so diagrams were not rendered here.
To render: install a JDK, then `java -jar plantuml.jar -checkonly docs/architecture/uml/*.puml` (syntax) or `-tsvg` (images).
Do not paste diagrams into public online renderers without owner approval: they describe private architecture.

## Differences: code vs architecture v0.2
| # | Architecture v0.2 | Code at 1144c28 | Status |
|---|---|---|---|
| 1 | `ChecklistItem 1--* Observation 1--* EvidenceAsset` | observation = `status` + `comment` on `case_checklist_items`; evidence links to the item | open decision |
| 2 | `ReportVersion` with change log | report built per request; `ReportSnapshot` not stored; `inspection_reports` table unused | planned (proposal in K-010 design) |
| 3 | `AssessmentService` findings graph | deterministic mapping in `modules/report/build.ts` | partial |
| 4 | `QuestionSuggestionService` | questions are typed by the user | planned |
| 5 | `AIAnalysisProvider` for intake | only `DeterministicAnalysisProvider` (prepared fixtures, pasted text) | partial |
| 6 | Thinking screen driven by stage events | intake is one synchronous request, no events | planned |
| 7 | UI languages EN/HE/RU/SR | K-018: UI, checklist, overview display, HTML and PDF report in all four, HE RTL; stored `lang` accepts `he` only after migration `20261120000000_hebrew_lang_v0_1` (prepared, not applied; until then the API answers 503 `language_not_ready`) | partial (migration pending) |
| 8 | `PropertyIdentity` / `PropertySource` | M3 `properties` / `property_sources` (M0 record in `current_record`) | aligned (naming differs) |
| 9 | `VisitSession` | `inspection_sessions` (only `active` is ever set) | aligned, lifecycle partial |
| 10 | OVH S3 private storage | `S3EvidenceStorage` + selection; legacy Vercel Blob still selectable | untested live (K-008b) |
| 11 | — | tables `visual_observations`, `renovation_estimates`, `captured_documents`, `expert_review_packages`, `inspection_reports` exist without code | schema only |
| 12 | Case statuses `reported`, `closed` | allowed by schema, never set | planned |
| 13 | `docs/architecture.md` (P0 plan, M0–M12) | describes the earlier P0 flow, not the current product | outdated, kept for history |

## K-043 note (2026-11-28)
Some rows of the differences table above are older than the code at `b15fba6` (for example rows on the AI provider, Hebrew
and OVH S3). The current list of differences between code and documents is
[`docs/handover/TECHNICAL_REFERENCE.md` §13.5](../../handover/TECHNICAL_REFERENCE.md). The table above is kept as history.
