# K-015 Requirements — activate approved architecture v0.3 rev1

## Context
Owner decision (K-015 task text, 2026-11-19): **Your Little Engineer Architecture v0.3 rev1 — APPROVED**, together with Q1–Q8 as proposed by MASTER after K-014. K-015 activates it in the repository: documents, steering, target UML, checks. No application change.

## Requirements (EARS)
1. THE repository SHALL hold the approved text as `docs/architecture/v0.3/` = candidate rev1 (`v0.3-proposed/` at `5e0172c`) with only status lines changed, pinned by SHA-256.
2. THE entry `docs/architecture/README.md` and root `README.md` SHALL name v0.3 rev1 as the only architecture in force and v0.2 as archived.
3. v0.2 content, the rev0 owner original, the rev1 candidate, K-013 and K-014 documents SHALL stay unchanged (only manifest status notes may be added).
4. THE owner decisions Q1–Q8 SHALL be recorded in a decision register next to the approved package, with the approval record (date, decision, hashes).
5. Steering SHALL apply `docs/architecture/k013/STEERING_PROPOSAL.md` §2, each item checked against v0.3 rev1 and Q1–Q8; the pipeline `Architecture -> UML impact -> Kiro Spec -> Implementation -> Tests -> Evidence -> MASTER Acceptance` and the `MANDATORY — DOCUMENT CONFORMITY GATE` SHALL open every task.
6. Kiro Crew SHALL NOT change the approved architecture; changes go through the owner change procedure (v0.3 08) and a new revision.
7. Target UML for v0.3 rev1 SHALL be active in `docs/architecture/uml/v0.3/` with correct stereotypes (`implemented`, `partial`, `planned`, `roadmap`, `untested_live`, `legacy`); drafts and baseline diagrams SHALL be kept.
8. Evidence SHALL be in `.kiro/evidence/runs/K-015/RUN.md` with documents read, changes, actual Crew use, checks, SHA; missing proof SHALL be marked `EVIDENCE INCOMPLETE`.
9. Checks SHALL cover statuses, archive integrity, links, matrices, `npm run docs:uml`, `npx tsc --noEmit`, `npm test`; skipped checks SHALL be listed.
10. No application code, Neon, S3/IAM, secrets, Vercel, push, deploy, branches, PRs, registration, payments or AI.
