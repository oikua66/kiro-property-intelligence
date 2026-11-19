# Architecture documentation — start here

| Version | Status | Where | Use it for |
|---|---|---|---|
| **v0.2** | **APPROVED — in force** | [v0.2/](v0.2/MANIFEST.md) (read-only archive, hashes checked) | every task until the owner approves v0.3 |
| v0.3 | **PROPOSED — not binding** | [v0.3-proposed/](v0.3-proposed/MANIFEST.md) rev1 (K-014 reconciliation, approval candidate); owner original rev0 in [v0.3-proposed/rev0-owner/](v0.3-proposed/rev0-owner/MANIFEST.md) | discussion and approval only |
| v0.1 (P0 plan) | historical | [../architecture.md](../architecture.md) | history of the M0–M12 plan |

Rule: a v0.3 statement is not a requirement until the owner approves v0.3 in writing. No answer is not approval.
Approval is recorded in this table (date, owner, package hash) and in `.kiro/evidence/build-log.md`.

## Read order
1. Approved package: [v0.2/README.md](v0.2/README.md), then `01`–`05`.
2. Proposed package (for review): [v0.3-proposed/README.md](v0.3-proposed/README.md), then `01`–`09`.
3. K-013 review of v0.3 against the repository: [k013/README.md](k013/README.md) (conformity matrix, contradictions, UML draft, evidence audit).
4. K-014 reconciliation (rev1): [k014/README.md](k014/README.md) (full traceability, closed contradictions, Legal/B2B/Search review, owner questions).

## Implemented state and process
| Document | Content |
|---|---|
| [uml/README.md](uml/README.md) | PlantUML of the code as implemented, stereotypes, code-vs-v0.2 differences |
| [uml/proposed-v0.3/](uml/proposed-v0.3/README.md) | draft diagrams for v0.3, everything new is `<<planned>>`/`<<roadmap>>` |
| [DEVELOPMENT_PIPELINE.md](DEVELOPMENT_PIPELINE.md) | task pipeline, conformity gate, evidence rules |
| [INTEGRATION_READINESS.md](INTEGRATION_READINESS.md) | open live/integration steps and their approvals |
| `.kiro/steering/*.md` | rules loaded into every Kiro session |
| `.kiro/specs/*/` | Kiro specs per task |
| `.kiro/evidence/build-log.md` | what was done, how it was verified, commit SHA |

## Source-of-truth order (from v0.2 README)
Current owner concept > existing non-destructive code contracts > archived plans.
Official Kiroween rules decide eligibility. The code decides what is implemented.
