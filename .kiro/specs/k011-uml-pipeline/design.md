# K-011 Design

## Files
| File | Job |
|---|---|
| `docs/architecture/uml/component.puml` | page, `api/*.ts`, modules, ports, Neon, OVH S3, providers, planned services |
| `docs/architecture/uml/domain.puml` | all migration tables (`table: <name>`), value objects, planned entities |
| `docs/architecture/uml/sequence-intake-to-report.puml` | main path with planned steps in groups |
| `docs/architecture/uml/state-case.puml` | case, session, item, question (`' enum-check:` lines) |
| `docs/architecture/uml/state-evidence.puml` | evidence lifecycle with compensation and sweep |
| `docs/architecture/uml/README.md` | legend, validation, code-vs-architecture differences |
| `docs/architecture/DEVELOPMENT_PIPELINE.md` | workflow, impact template, when a diagram changes |
| `docs/architecture/INTEGRATION_READINESS.md` | pending operations checklist |
| `scripts/uml-check.ts` | offline lint + drift checks (`npm run docs:uml`) |
| `tests/docs/uml.test.ts` | runs the checker inside `npm test` |
| `.kiro/steering/development-pipeline.md` | workflow rules for every Kiro session |

## Drift checks
- `/api/<x>` in any diagram ⇒ `api/<x>.ts` exists; every `api/*.ts` appears in `component.puml`.
- every `modules/<dir>` exists and appears in `component.puml`.
- tables in `infra/database/neon/*.sql` ⇔ `table: <name>` in `domain.puml` (both ways, once each).
- `' enum-check: t.c` ⇒ every value of the latest SQL CHECK for `t.c` is a state token.

## Why not real PlantUML parsing
No Java runtime on this Mac; a JDK + `plantuml.jar` is a large install. The structural lint covers the common breakages; full `-checkonly` is documented for when Java exists. Online renderers are not used (private architecture).

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | created | baseline |
| domain | created | baseline |
| sequence-intake-to-report | created | baseline |
| state-case | created | baseline |
| state-evidence | created | baseline |
