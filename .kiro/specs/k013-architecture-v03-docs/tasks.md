# K-013 Tasks

- [x] 1. Conformity gate: read v0.2, v0.3 (01–09), steering, specs, agents, hooks, contracts, UML, git (req 4–6)
  - Evidence required: list of documents read, gate table. Verified by: `design.md` gate table, `k013/CONFORMITY_MATRIX.md` §1
- [x] 2. Place packages: `docs/architecture/v0.2/`, `docs/architecture/v0.3-proposed/`, manifests, entry README, root README pointer (req 1–3)
  - Evidence required: SHA-256 of every file. Verified by: `tests/docs/architecture-package.test.ts` (hash test)
- [x] 3. Conformity matrix, gaps, contradictions (req 4–6)
  - Evidence required: matrix with IDs from 09. Verified by: MASTER review
- [x] 4. Steering: gate, pipeline with Evidence, evidence rules; v0.3 rules as proposal only (req 3, 7, 8)
  - Evidence required: steering diff. Verified by: architecture-package tests (gate/pipeline/not-in-force)
- [x] 5. UML drafts v0.3 + impact table (req 10)
  - Evidence required: 5 `.puml` drafts. Verified by: `npm run docs:uml` (`checkProposedUml`), draft tests
- [x] 6. Evidence audit (req 9)
  - Evidence required: facts from files/git only. Verified by: `k013/EVIDENCE_AUDIT.md`, `.kiro/evidence/runs/K-013/RUN.md`
- [x] 7. Doc checks in `npm test`; full `npm test` (req 11)
  - Evidence required: command, counts, exit code. Verified by: build-log K-013 section
- [x] 8. Local commit; no push, no app/infra change (req 12)
  - Evidence required: `git diff --stat` limited to docs/.kiro/scripts/tests/README. Verified by: MASTER report (SHA)
- [ ] 9. Owner decision on v0.3 and on C-01…C-12
  - Evidence required: approval record in `docs/architecture/README.md`. Verified by: owner
