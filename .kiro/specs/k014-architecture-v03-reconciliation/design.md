# K-014 Design

## Document Conformity Gate
Read: v0.2 README + 01–05; v0.3 rev0 README + 01–09; K-013 `docs/architecture/k013/*`; `.kiro/steering/*`; `.kiro/specs/*`; `contracts/*.schema.json`; `docs/architecture/uml/**`; code facts for G-02 (`modules/inspection-case/evidence/image.ts`) and G-09 (`modules/search/index.ts`).

| Requirement | Document / section | Action | Result |
|---|---|---|---|
| Edit v0.3 PROPOSED | K-014 §9 allows; K-013 test pins rev0 hashes | keep rev0 in `v0.3-proposed/rev0-owner/` (git mv, hashes kept); rev1 in `v0.3-proposed/` | OK |
| Keep v0.2 archive | K-014 §9; v0.2 README | untouched; hash test stays | OK |
| Close C-01…C-12 | K-014 §3 MASTER decisions | wording with `[MST]` basis; owner still approves | OK |
| C-02 fate of K-012b code | no MASTER decision on push/revert | stays open → owner question | OPEN |
| C-04 exact hackathon scope | MASTER: separate target and mandatory; no list given | table with v0.2 / rev0 / code; owner confirms | OPEN (decision) |
| C-08 matching visibility | MASTER: separate entities, no auto publication | entities separated; matching service design stays open | OK + OPEN detail |
| Restore G-01…G-10 | K-014 §2; sources v0.2 and REPO | added with original status | OK |
| Legal/Privacy check | K-014 §4; rev0 06 | add §10 completeness/status table, only "не определено" where missing | OK |
| Search & B2B | K-014 §5; rev0 01 §5–6, 03 | split into four blocks | OK |
| Glossary, M0–M12 map | K-014 §3 C-11, §6 | new `10_GLOSSARY_AND_MODULE_MAP.md` | OK |
| UML | K-014 §6 | only `uml/proposed-v0.3/` | OK |
| Steering | not in K-014 §9 allowed list | no steering change | OK (none) |

## Layout
- `docs/architecture/v0.3-proposed/rev0-owner/` — owner text, unchanged, hashes in `MANIFEST.md`.
- `docs/architecture/v0.3-proposed/*.md` — rev1 (K-014), each file starts with the PROPOSED rev1 banner; inline changes tagged `K-014` with a basis label.
- `docs/architecture/k014/` — README, `RECONCILIATION.md` (C register), `TRACEABILITY_K014.md` (all 09 IDs + G + C with status), `REVIEW_LEGAL_B2B_SEARCH.md`, `OWNER_DECISIONS.md`.
- `.kiro/evidence/runs/K-014/RUN.md`.

## Checks
- `tests/docs/architecture-package.test.ts`: rev0 hashes; rev1 banner in every file; status table; traceability completeness (every ID has a status from a fixed list); no "v0.3 approved" claim.
- `scripts/uml-check.ts` `DOC_FILES` extended to k014 and rev1 files.

## Rejected
- Editing rev0 in place: loses the owner original.
- Changing steering now: not in the allowed list of K-014; v0.3 rules wait for approval (K-013 STEERING_PROPOSAL).
- Deciding the K-012b push/revert or the exact hackathon scope: owner decisions.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | baseline unchanged; draft `proposed-v0.3/component-v0.3.puml` updated |
| domain | none | baseline unchanged; draft `domain-v0.3.puml` updated to glossary terms |
| sequence-intake-to-report | none | baseline unchanged; drafts `sequence-v0.3-*.puml` updated |
| state-case | none | no status change |
| state-evidence | none | no lifecycle change |
