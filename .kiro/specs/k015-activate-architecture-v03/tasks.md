# K-015 Tasks

- [x] 1. Gate: re-read v0.2, v0.3 rev1/rev0, K-013, K-014, steering, specs, contracts, UML; verify `5e0172c`, `9b54cc1` (req 1–5)
  - Evidence required: gate table. Verified by: `design.md`
- [x] 2. Approved copy `docs/architecture/v0.3/` (status lines only), MANIFEST hashes, APPROVAL.md with Q1–Q8 (req 1, 4)
  - Evidence required: line-diff test, hashes. Verified by: `tests/docs/architecture-package.test.ts`
- [x] 3. Entry README, root README, v0.2 and candidate manifests marked archived/superseded (req 2, 3)
  - Evidence required: status test. Verified by: architecture-package tests
- [x] 4. Steering activation per STEERING_PROPOSAL §2 (req 5, 6)
  - Evidence required: steering diff, item table. Verified by: steering tests, MASTER
- [x] 5. Target UML `uml/v0.3/` (req 7)
  - Evidence required: 5 diagrams. Verified by: `npm run docs:uml`
- [x] 6. Checks: statuses, archives, links, matrices, docs:uml, tsc, npm test (req 9)
  - Evidence required: commands, counts, exit codes. Verified by: `.kiro/evidence/runs/K-015/RUN.md`
- [x] 7. Evidence run note, build-log section, local commit, SHA follow-up (req 8, 10)
  - Evidence required: SHA. Verified by: MASTER
