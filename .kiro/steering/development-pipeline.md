# Development Pipeline Steering

## Architecture in force
- In force: architecture **v0.3 rev2**, APPROVED by the owner on 2026-11-21 (K-018; `docs/architecture/v0.3/`, hashes in `MANIFEST.md`); rev1 (2026-11-19) is history in `docs/architecture/v0.3-rev1/`. Owner decisions Q1–Q8 and R1–R8: `docs/architecture/v0.3/APPROVAL.md`. Entry point: `docs/architecture/README.md`.
- v0.2 (`docs/architecture/v0.2/`) is ARCHIVED. `docs/architecture/v0.3-proposed/`, `docs/architecture/v0.3-rev1/`, `k013/`, `k014/` are history. None of them is a requirement source.
- Kiro Crew never edits the approved architecture. A needed change is reported to MASTER as a change request (v0.3 08 «Процедура решения»); only the owner approves a new revision.

## MANDATORY — DOCUMENT CONFORMITY GATE (first block of every task)
- Before any change: read `docs/architecture/v0.3/README.md`, then 01–10 and `APPROVAL.md`; these steering files; the relevant Kiro specs; contracts (`contracts/*.schema.json`); UML (`docs/architecture/uml/`); the actual code.
- Output a table `requirement -> document/section -> action -> OK / CONFLICT / NO BASIS` in the spec `design.md` (or the report for doc-only tasks).
- On CONFLICT or NO BASIS: do not implement that part; report it to MASTER with the exact document reference. Continue independent parts. Do not invent requirements; do not present roadmap items as implemented.
- An open technical decision of v0.3 09 §H (O1–O12) is taken by the owner before the component that needs it is built (Q8). Without it: STOP for that component.
- A missing document is a STOP: ask for the exact path; do not work from memory.
- User-facing tasks (from K-018 rework 3, KCF-001): `design.md` also has the traceable table `| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |` (see `docs/architecture/DEVELOPMENT_PIPELINE.md` step 0a). Check every access mode of the published app (signed in, sign-in not available); a screen that exists only as a fallback is still checked against the requirements. Tests must not encode a behaviour the approved documents forbid.
- Significant Crew failures and their fixes are recorded in `docs/kiroween/KIRO-CREW-FIELD-REPORT.md` (KCF-nnn: Requirement -> Instruction -> Actual Result -> Evidence -> Impact -> Correction -> Prevention).

## Pipeline
- Every task follows: Architecture conformity -> UML impact assessment -> Kiro Spec -> Implementation -> Tests (+ UML reconciliation) -> Evidence -> MASTER acceptance.
- Every spec `design.md` contains a "UML impact" table (component, domain, sequence, state-case, state-evidence). Write `none` with a reason when nothing changes.
- Implemented-state diagrams live in `docs/architecture/uml/*.puml` and follow the code. Target diagrams of the approved architecture live in `docs/architecture/uml/v0.3/`; when code is built, change the stereotype there and add it to the implemented-state diagram. `docs/architecture/uml/proposed-*/` are history.
- `npm test` runs `npm run docs:uml`; it fails on drift between diagrams and code (endpoints, modules, tables, status values).
- Code is the reference for implemented behavior; the approved architecture is the authority for intended behavior. Record differences in `docs/architecture/uml/README.md` instead of rewriting decisions.
- Never draw a service, table or endpoint as implemented unless it exists; use `<<planned>>` or `<<roadmap>>`.
- The application runtime never depends on Kiro.
- Priorities until the feature freeze on 2026-11-28 (Q2, Q3): registration, user material upload, real AI, inspection, PDF, data protection.

## Evidence
- Rules: `.kiro/steering/evidence-policy.md`. A task without the required evidence is `EVIDENCE INCOMPLETE`.

## Delivery to the owner (operational rule, from K-018; not an architecture change)
- For a user-facing task the executor implements it, publishes it through the CI/CD pipeline (Development and Production; automatic deployment after passing checks, blocked on failure, release SHA recorded, rollback possible — v0.3 rev2 03, R3), checks the real user scenario on the published version, and gives the owner a "View" link with the steps to try. Until CI/CD exists, the agreed environment is a Vercel Preview; Production migrations and secret changes need the owner.
- Status after delivery: `DEPLOYED — AWAITING OWNER ACCEPTANCE`. It becomes `ACCEPTED` only after the owner confirms explicitly. A function that does not work keeps the task in `REWORK REQUIRED` until it is fixed and shown again.
- A local commit, finished documents or a Vercel `READY` state are not a finished task. Local mocks are never reported as the published scenario.
- If publishing is blocked (permission, migration, missing provider), report one real blocker with the exact safe resolution; do not mark the task done.
