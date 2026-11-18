# K-009 Design

```
POST /api/case {intake:{fixture|sources}}  (server token)
  -> IntakeService.analyze(sources)
       -> AIAnalysisProvider (DeterministicAnalysisProvider: extract -> understand)
       -> buildOverview  -> FreeOverview (overview-v0.1)
       -> profileFromUnderstanding -> PropertyProfile (known values only)
  -> NeonCaseRepository.createCase({profile, intake})   one transaction:
       properties (M0 v0.1 + sources/description/data_quality.conflicts)
       property_sources (verbatim originals + extraction status)
       property_conflicts (contradictions, status open)
       inspection_cases (profile jsonb)
       case_events: case.created, intake.analyzed {overview}
GET /api/case?id=&action=overview  (case token)
```

## Modules
| File | Job |
|---|---|
| `modules/property-intake/types.ts` | contracts: sources, claims, citations, understanding, `FreeOverview`, `AIAnalysisProvider` |
| `modules/property-intake/extract.ts` | rule-based extraction (EN/SR/RU) with exact quotes; status by source kind |
| `modules/property-intake/classify.ts` | `PropertyTypeClassifier`: merge, contradictions, type/subtype, missing facts, inferred context |
| `modules/property-intake/overview.ts` | focus areas from facts, checklist codes, next actions; profile mapping |
| `modules/property-intake/service.ts` | `IntakeService`, `DeterministicAnalysisProvider`, input validation, M0 enrichment |
| `fixtures/intake/demo-properties.ts` | fictional apartment and house |

## Decisions
- No migration: provenance uses existing M3 tables, the overview is an event payload; `PropertyProfile` gains optional facts in the existing jsonb.
- Register extract = `confirmed` (a recorded value, not a physical check). Everything else at intake is `reported` or `inferred`.
- Checklist rules read the new facts: balcony only if not reported absent, elevator/top-floor/low-floor/basement/septic/well only when reported, flue only for combustion or unknown heating.
- Overview text is English for now; the UI localizes headings and statuses (RU/SR/EN).
