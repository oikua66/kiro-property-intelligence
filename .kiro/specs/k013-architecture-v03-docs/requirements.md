# K-013 Requirements — prepare the repository for architecture v0.3 (documents only)

## Context
The owner delivered architecture package v0.3 (Russian, `PROPOSED`). v0.2 (2026-11-18) is the approved baseline. K-013 places v0.3 in the repository for review without approving it and without changing the application.

## Requirements (EARS)
1. THE repository SHALL contain the owner v0.3 package unchanged, marked `PROPOSED`, and the approved v0.2 package unchanged as an archive, both with SHA-256 manifests.
2. THE repository SHALL have one documentation entry point (`docs/architecture/README.md`) that states which version is in force; the root `README.md` SHALL point to it.
3. THE system of documents SHALL NOT declare v0.3 in force anywhere until the owner approves it.
4. THE K-013 review SHALL contain a conformity matrix `existing requirement -> v0.3 change -> affected repository files`, covering the 16 directions of task §3.
5. WHEN a v0.2 or repository decision is missing from v0.3, THE review SHALL list it; nothing SHALL be removed without an owner decision.
6. WHEN documents contradict each other or the code, THE review SHALL record the contradiction for the owner and SHALL NOT resolve it.
7. THE steering SHALL require a Document Conformity Gate at the start of every task and the pipeline `Architecture -> UML impact -> Kiro Spec -> Implementation -> Tests -> Evidence -> MASTER acceptance`, keeping the existing UML reconciliation step.
8. THE steering SHALL require, for every later task: Kiro spec, actual Crew actions, test results, build-log entry, commit SHA; agent runs, session IDs and hooks SHALL NOT be invented.
9. THE review SHALL state which Kiro Crew evidence exists and which is missing, from the files and git only.
10. UML drafts for v0.3 SHALL cover users/registration, portfolio, organization/agency, property/inspection, access rights, personal data processing, AI analysis, search and report reuse, and SHALL mark every new element `<<planned>>` or `<<roadmap>>`.
11. Documentation checks SHALL run in `npm test` and fail on: archive changes, v0.3 declared in force, missing evidence fields in specs from K-013 on, drafts claiming non-existent endpoints, modules or tables.
12. THE task SHALL NOT change application code, migrations, infrastructure, Production, branches or remotes.
