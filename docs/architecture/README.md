# Architecture documentation — start here

| Version | Status | Where | Use it for |
|---|---|---|---|
| **v0.3 rev2** | **APPROVED — in force** (owner, 2026-11-21, K-018) | [v0.3/](v0.3/MANIFEST.md) (hashes pinned); approval records, Q1–Q8 and R1–R8: [v0.3/APPROVAL.md](v0.3/APPROVAL.md) | every task: the only source of truth |
| v0.3 rev1 | history (in force 2026-11-19 … 2026-11-21) | [v0.3-rev1/](v0.3-rev1/MANIFEST.md) (byte-identical copy, hashes pinned) | traceability only |
| v0.3 rev1 candidate, rev0 | history | [v0.3-proposed/](v0.3-proposed/MANIFEST.md) (approved candidate, unchanged), [v0.3-proposed/rev0-owner/](v0.3-proposed/rev0-owner/MANIFEST.md) (owner original) | traceability only |
| v0.2 | **ARCHIVED** (in force 2026-11-18 … 2026-11-19) | [v0.2/](v0.2/MANIFEST.md) (read-only, hashes checked) | traceability only |
| v0.1 (P0 plan) | historical | [../architecture.md](../architecture.md) | history of the M0–M12 plan |

## Approval record
| Version | Decision | Date | Hashes |
|---|---|---|---|
| v0.2 | approved working baseline | 2026-11-18 | [v0.2/MANIFEST.md](v0.2/MANIFEST.md) |
| v0.3 rev1 | APPROVED with Q1–Q8 (K-015) | 2026-11-19 | candidate: [v0.3-proposed/](v0.3-proposed/MANIFEST.md); active copy kept: [v0.3-rev1/MANIFEST.md](v0.3-rev1/MANIFEST.md) |
| v0.3 rev2 | APPROVED with R1–R8 (K-018): one product, Development/Production with CI/CD, one AI provider, proportional minimization, user confirmation | 2026-11-21 | [v0.3/APPROVAL.md](v0.3/APPROVAL.md), [v0.3/MANIFEST.md](v0.3/MANIFEST.md) |

Changes to the approved architecture: only by the owner, through the change procedure in `v0.3/08_CHANGE_CONTROL_AND_TRACEABILITY.md`, as a new revision recorded here. Kiro Crew does not edit `v0.3/`.

## Read order
1. Architecture in force: [v0.3/README.md](v0.3/README.md), then `01`–`10`, then [v0.3/APPROVAL.md](v0.3/APPROVAL.md).
2. Target UML of v0.3: [uml/v0.3/README.md](uml/v0.3/README.md). Implemented state: [uml/README.md](uml/README.md).
3. History: [v0.3-rev1/](v0.3-rev1/MANIFEST.md), [k013/README.md](k013/README.md) (K-013 review), [k014/README.md](k014/README.md) (K-014 reconciliation), [v0.2/README.md](v0.2/README.md).

## Implemented state and process
| Document | Content |
|---|---|
| [uml/README.md](uml/README.md) | PlantUML of the code as implemented, stereotypes, code-vs-architecture differences |
| [uml/v0.3/](uml/v0.3/README.md) | target diagrams of the approved v0.3 (rev2); anything not built is `<<planned>>`/`<<roadmap>>` |
| [uml/proposed-v0.3/](uml/proposed-v0.3/README.md) | K-013/K-014 drafts (history) |
| [DEVELOPMENT_PIPELINE.md](DEVELOPMENT_PIPELINE.md) | task pipeline, conformity gate, evidence rules |
| [INTEGRATION_READINESS.md](INTEGRATION_READINESS.md) | open live/integration steps and their approvals |
| `.kiro/steering/*.md` | rules loaded into every Kiro session |
| `.kiro/specs/*/` | Kiro specs per task |
| `.kiro/evidence/build-log.md` | what was done, how it was verified, commit SHA |

## Source-of-truth order (v0.3 README)
Approved v0.3 rev2 and owner decisions (APPROVAL.md) > existing non-destructive code contracts > archived versions.
Official Kiroween rules decide eligibility. The code decides what is implemented.
