# K-011 UML Baseline & Development Pipeline — Requirements

## Story
As MASTER, I want text UML diagrams that match the code, and a workflow that keeps them matching, so every later task shows its architectural impact.

## Acceptance criteria (EARS)
1. THE repository SHALL contain PlantUML text diagrams in `docs/architecture/uml/`: component, domain, sequence (intake → overview → inspection → report/PDF), state (case and evidence).
2. Diagrams SHALL mark each element as implemented, partial, off by default, untested live, migration pending, schema only, legacy, planned or roadmap.
3. Diagrams SHALL NOT present services, tables or endpoints as implemented unless they exist in code.
4. WHEN code and architecture v0.2 differ THE README SHALL list the difference instead of changing either.
5. THE workflow `Requirements → UML impact → Kiro Spec → Implementation → Tests → UML reconciliation → MASTER acceptance` SHALL be documented, with a "no UML change" option for small tasks.
6. `npm test` SHALL fail when diagrams drift from code: endpoints, module folders, migration tables, status values.
7. THE limitation of local PlantUML rendering SHALL be documented if Java is not available.
8. An integration readiness checklist SHALL list pending pushes, migrations, live checks, credentials, packaging, licensing, deployment and submission, without executing them.
9. THE application runtime SHALL NOT change or depend on Kiro.
