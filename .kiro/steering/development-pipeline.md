# Development Pipeline Steering

- Every task follows: Requirements -> UML impact assessment -> Kiro Spec -> Implementation -> Tests -> UML reconciliation -> MASTER acceptance.
- Every spec `design.md` contains a "UML impact" table (component, domain, sequence, state-case, state-evidence). Write `none` with a reason when nothing changes.
- Diagrams live in `docs/architecture/uml/*.puml`. Update only the affected ones.
- `npm test` runs `npm run docs:uml`; it fails on drift between diagrams and code (endpoints, modules, tables, status values).
- Code is the reference for implemented behavior; the architecture package is the authority for intended behavior. Record differences in `docs/architecture/uml/README.md` instead of rewriting decisions.
- Never draw a service, table or endpoint as implemented unless it exists; use `<<planned>>` or `<<roadmap>>`.
- The application runtime never depends on Kiro.
