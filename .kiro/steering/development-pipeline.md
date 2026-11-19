# Development Pipeline Steering

## Approved architecture
- In force: architecture package **v0.2** (`docs/architecture/v0.2/`, APPROVED 2026-11-18). Entry point: `docs/architecture/README.md`.
- `docs/architecture/v0.3-proposed/` is **PROPOSED**. It is not a requirement source until the owner approves it; its statements may only be cited as proposals.

## Document Conformity Gate (first step of every task)
- Before any change: read the approved package (README, then 01–05), these steering files, the relevant Kiro specs, contracts (`contracts/*.schema.json`) and UML, and the actual code.
- Output a table `requirement -> document/section -> action -> OK / CONFLICT / NO BASIS` in the spec `design.md` (or the report for doc-only tasks).
- On CONFLICT or NO BASIS: do not implement that part; report it to MASTER with the exact document reference. Do not invent requirements; do not present roadmap items as implemented.
- A missing document is a STOP: ask for the exact path; do not work from memory.

## Pipeline
- Every task follows: Architecture conformity -> UML impact assessment -> Kiro Spec -> Implementation -> Tests (+ UML reconciliation) -> Evidence -> MASTER acceptance.
- Every spec `design.md` contains a "UML impact" table (component, domain, sequence, state-case, state-evidence). Write `none` with a reason when nothing changes.
- Diagrams live in `docs/architecture/uml/*.puml`. Update only the affected ones. Drafts for an unapproved architecture live in `docs/architecture/uml/proposed-*/` and use only `<<planned>>`/`<<roadmap>>` for new elements.
- `npm test` runs `npm run docs:uml`; it fails on drift between diagrams and code (endpoints, modules, tables, status values).
- Code is the reference for implemented behavior; the architecture package is the authority for intended behavior. Record differences in `docs/architecture/uml/README.md` instead of rewriting decisions.
- Never draw a service, table or endpoint as implemented unless it exists; use `<<planned>>` or `<<roadmap>>`.
- The application runtime never depends on Kiro.

## Evidence (required from K-013 on; a task without it is `EVIDENCE INCOMPLETE`)
- Kiro spec `.kiro/specs/<task>/{requirements,design,tasks}.md` before code; `tasks.md` has `Evidence required:` and `Verified by:` lines.
- Record what Crew actually did: role/agent, commands run, decisions. Never invent session IDs, timestamps, agent runs or tool output; label agent-written notes as such. Optional run notes: `.kiro/evidence/runs/<task>/`.
- Record tests: command, where it ran (offline / pg-mem / live Neon development / Preview), PASS / FAIL / SKIP counts, exit code. Offline or mocked is never reported as live.
- Append a section to `.kiro/evidence/build-log.md` with the task ID, base SHA and the commit SHA (or `local-only, see report` when the SHA is not known at writing time). Mark unpushed commits local-only.
- Hooks are reported as working only when a hook file exists and its run was observed. `.kiro/hooks/README.md` lists planned hooks only.
- No secrets, personal data or private documents in evidence files.
