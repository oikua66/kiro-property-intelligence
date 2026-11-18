# K-009 Tasks

- [x] Read architecture v0.2 and the existing M0, profile, case, checklist, M9 and UI code.
- [x] Contracts: sources, claims with citations, statuses, `FreeOverview` (overview-v0.1), `AIAnalysisProvider`.
- [x] Deterministic extraction (EN/SR/RU) with verbatim quotes; URL/document marked unsupported.
- [x] PropertyTypeClassifier: merge, contradictions, unknown type, missing facts, inferred context.
- [x] Fictional apartment and house fixtures with distinct facts and conflicts.
- [x] Free overview with focus areas mapped to checklist codes; no costs or diagnoses.
- [x] Fact-driven checklist rules (apartment vs house).
- [x] Case API: create from intake (transactional, no migration), `action=overview` with case-token isolation.
- [x] Mobile page: demo apartment/house buttons, "What we learned" view.
- [x] Tests: unit, API on in-memory Postgres, page (jsdom). Full suite and builds green.
- [ ] Live Neon run of the intake path (needs owner approval for development writes).
- [ ] Localized overview text (currently English content, localized headings).
- [ ] AI provider for new listings (needs an approved provider and spending limit).
