# Development pipeline (from K-011 on; conformity gate and evidence step from K-013 on)

```
Architecture conformity -> UML impact assessment -> Kiro Spec -> Implementation -> Tests (+ UML reconciliation) -> Evidence -> MASTER acceptance
```

The binding rules are in `.kiro/steering/development-pipeline.md` and `.kiro/steering/evidence-policy.md`. Architecture in force: [v0.3 rev2](v0.3/MANIFEST.md) (APPROVED 2026-11-21, decisions Q1–Q8 and R1–R8 in [v0.3/APPROVAL.md](v0.3/APPROVAL.md); rev1 history in [v0.3-rev1/](v0.3-rev1/MANIFEST.md)); [v0.2](v0.2/MANIFEST.md) is archived. Every task starts with `MANDATORY — DOCUMENT CONFORMITY GATE`.

| Step | Output | Who |
|---|---|---|
| 0. Document Conformity Gate | table `requirement -> document/section -> action -> OK / CONFLICT / NO BASIS`; conflicts go to MASTER, not into code | Crew |
| 0a. Traceable gate (from K-018 rework 3, user-facing tasks; operational, KCF-001) | in `design.md` a table with the header `| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |`: one row per requirement the user flow touches (entry, screens, data), exact file + section, the test or step that proves it, the code that implements it, and the result on the published version for **every access mode** the published app has (e.g. signed in / sign-in not available). A row without a published check is not done | Crew |
| 1. Requirements | MASTER task text; read the architecture package and the relevant code first | MASTER, Crew |
| 2. UML impact assessment | one line per diagram: `none` or what changes (template below) | Crew |
| 3. Kiro Spec | `.kiro/specs/<task>/requirements.md`, `design.md`, `tasks.md`; design includes the impact table | Crew |
| 4. Implementation | local code, local commit(s) in the feature branch | Crew |
| 5. Tests | `npm test` (includes `npm run docs:uml`), builds; live tests on Development; *(rev2)* the same checks run in CI/CD and block a release on failure | Crew, CI |
| 6. UML reconciliation | update only the affected diagrams; re-run `npm run docs:uml`; record "no UML change" when true | Crew |
| 7. Evidence | build-log section (task ID, base SHA, commit SHA or `local-only`), test commands/counts/exit codes and where they ran, actual Crew actions; `tasks.md` has `Evidence required:` / `Verified by:` | Crew |
| 7b. Delivery (from K-018, user-facing tasks) | *(rev2)* publish through CI/CD (Development, then Production: automatic deployment after passing checks, blocked on failure, release SHA recorded, rollback possible; until CI/CD exists: Vercel Preview), verify the real scenario there, give the owner a "View" link; status `DEPLOYED — AWAITING OWNER ACCEPTANCE` → `ACCEPTED` only on explicit owner confirmation, else `REWORK REQUIRED` | Crew, owner |
| 8. MASTER acceptance | report: what changed, tests, diagrams touched, open differences, evidence pointers; without evidence the task is `EVIDENCE INCOMPLETE` | MASTER |

## UML impact template (put in `design.md` of every spec)
```
## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | no new module, endpoint, port or external service |
| domain | none | no table, column with meaning, or value contract change |
| sequence-intake-to-report | none | main path unchanged |
| state-case | none | no status value or transition change |
| state-evidence | none | evidence lifecycle unchanged |
```

## When a diagram must change
| Change in the task | Diagram |
|---|---|
| new or removed `api/*.ts`, `modules/*` folder, port/adapter, external service | component |
| new table, new meaningful column, new value contract (`overview-v*`, `report-v*`) | domain |
| new step or order change on the intake → overview → inspection → report path | sequence |
| new status value, new transition, new compensation/cleanup rule | state-case / state-evidence |
| planned item becomes code | change its stereotype (`planned` → `implemented` / `partial` …) |
| pure refactor, copy, styling, tests, docs | none — say so in the spec |

The checker fails when tables, endpoints, modules or status values drift from the diagrams, so drift shows up in `npm test`.
Small tasks do not redraw diagrams: they record `none` with a one-line reason.

## Rules
- Do not draw services, tables or endpoints that do not exist without a `planned`/`roadmap` stereotype.
- When code and the architecture package disagree, add a row to the differences table in [uml/README.md](uml/README.md); do not change the architecture decision.
- Diagrams are text (`.puml`) only; no generated images are committed unless MASTER asks.
- The application never calls Kiro at runtime; this pipeline is a development practice only.
