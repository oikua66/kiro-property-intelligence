# K-015 Design

## MANDATORY — DOCUMENT CONFORMITY GATE
Read: v0.2 (README, 01–05); v0.3 rev1 candidate (README, 01–10) and rev0; K-013 (`CONFORMITY_MATRIX`, `CONTRADICTIONS`, `STEERING_PROPOSAL`, `UML_IMPACT`, `EVIDENCE_AUDIT`); K-014 (`TRACEABILITY_K014`, `RECONCILIATION`, `REVIEW_LEGAL_B2B_SEARCH`, `OWNER_DECISIONS`); `.kiro/steering/*`; `.kiro/specs/*`; `contracts/*`; `docs/architecture/uml/**`. Commits `5e0172c`, `9b54cc1` verified.

| Requirement | Document / decision | Action | Result |
|---|---|---|---|
| Activate v0.3 rev1 | owner decision K-015 §1 | approved copy `docs/architecture/v0.3/`, status lines only | OK |
| Archive v0.2 unchanged | K-015 §2.4; v0.3 08 procedure p.3 | MANIFEST note only; hashes test kept | OK |
| Keep rev0, rev1 candidate, K-013/K-014 | K-015 §2.5 | untouched; candidate MANIFEST gets a "superseded" note | OK |
| Q1 keep K-012b local, not main entry | owner Q1; rev1 01 §3, 03 | steering: no separate demo API as main entry | OK; note: pushing `feat/k-002-neon` would also publish `be93778` → reported to MASTER |
| Q2 priorities to 04.12 | owner Q2; rev1 01 §8a | recorded; judging deployment and privacy filter stay as 02/03 requirements ("защита данных") | OK |
| Q3 freeze 28.11 | owner Q3; O10 | recorded | OK |
| Q4 shared identity, isolated portfolios | owner Q4; rev1 01 §6 (was open) | recorded; register supersedes "open" note in 01 §6; target UML note updated | OK |
| Q5 ChatGPT/Kiro records separate | owner Q5; rev1 02, 07 | recorded; no history rewrite | OK |
| Q6 keep M0–M12 + map | owner Q6; rev1 10 | recorded; steering points to map | OK |
| Q7 English for submission only | owner Q7; rev1 02 | recorded | OK |
| Q8 decide stepwise before each component | owner Q8; 09 §H O1–O12 | recorded; steering: decision before implementation | OK |
| Steering from STEERING_PROPOSAL §2 | rev1 01, 03, 06, 07; Q1–Q8 | applied item by item (table below) | OK |
| Activate UML | K-015 §4 | copy drafts to `uml/v0.3/` with APPROVED header; drafts kept | OK |

## Steering items (STEERING_PROPOSAL §2) → check
| Item | Basis in v0.3 rev1 | Applied as |
|---|---|---|
| pipeline: in force v0.3 rev1, v0.2 archived | owner decision | `development-pipeline.md` |
| gate reads README → 01–10 + decision register | rev1 07 prologue | `development-pipeline.md` |
| evidence into `evidence-policy.md` | rev1 07 "меры после утверждения" | new file; pipeline keeps a pointer |
| account sign-in, server-side authorization per operation | rev1 01 §3, 03 | `architecture.md` |
| prepared materials via normal intake; no separate demo API as main entry | rev1 A11, Q1 | `architecture.md` |
| three searches separate; Russia rule | rev1 01 §5, §5a | `architecture.md` |
| judging deployment fixed | rev1 02, 03 | `architecture.md` |
| Kiro line (C-07) | rev1 03 | `architecture.md` line reworded |
| new versioned contracts before implementation; ownership outside M0 | rev1 03, Q4, Q8 | `contracts.md` (named, not created) |
| AI minimization, privacy gate, report reuse, M11, M12 line (C-06) | rev1 06 §4, §9; 01 §6, §8 | `safety.md` |
| new `privacy.md` without invented periods | rev1 06 §3, §5 | new file |
| Crew must not change approved architecture | K-015 §3; rev1 08 | `development-pipeline.md` |

## Layout
- `docs/architecture/v0.3/` README, 01–10 (approved), `APPROVAL.md` (approval record + Q1–Q8 register), `MANIFEST.md` (hashes).
- `docs/architecture/uml/v0.3/` five target diagrams (APPROVED), README.
- Kept: `v0.2/`, `v0.3-proposed/` (rev1 candidate + `rev0-owner/`), `uml/proposed-v0.3/`, `k013/`, `k014/`, baseline `uml/*.puml`.

## Checks
- `architecture-package.test.ts`: approved copy = candidate except allowed status lines; approved hashes pinned; entry README statuses; v0.2 archived note; steering declares v0.3 rev1 and not v0.2; evidence policy; decision register Q1–Q8.
- `uml-check.ts`: target dir `uml/v0.3/` linted with the draft rules and an `APPROVED` header.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | implemented baseline unchanged; target `uml/v0.3/component-v0.3.puml` activated |
| domain | none | no table change; target `uml/v0.3/domain-v0.3.puml` (Q4 note) |
| sequence-intake-to-report | none | code path unchanged; targets `uml/v0.3/sequence-v0.3-*.puml` |
| state-case | none | no status change |
| state-evidence | none | no lifecycle change |
