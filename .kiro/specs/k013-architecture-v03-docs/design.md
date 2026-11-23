# K-013 Design

## Document Conformity Gate
Read: v0.2 README + 01–05 (approved); v0.3 README + 01–09 (proposed); `.kiro/steering/*`; `.kiro/specs/*`; `.kiro/agents/*`; `.kiro/hooks/README.md`; `contracts/*.schema.json`; `docs/architecture/**`; git history; code at `be93778`.

| Requirement | Document / section | Action | Result |
|---|---|---|---|
| Documents only | v0.2 05 Owner approvals; v0.3 05 Approval boundaries | no change in `api/`, `modules/`, `infra/`, `vercel.json`, `package.json` | OK |
| Place v0.3 now | v0.3 08 procedure; 09 §J.7 says repo docs after approval | stored as PROPOSED, unchanged | CONFLICT → C-01, reported |
| Steering now | v0.3 07 (adapt to v0.2 until approval) | only v0.2-compatible rules; v0.3 rules in a proposal | OK |
| Keep K-012b | v0.2 03 G (conforms); v0.3 A11/A16/§I (conflicts) | no change | CONFLICT → C-02, reported |
| UML drafts | steering pipeline: planned/roadmap only | `uml/proposed-v0.3/` + checker | OK |
| Evidence rule | task §6; v0.3 07 | steering + test | OK |

Full matrix: `docs/architecture/k013/CONFORMITY_MATRIX.md`. Contradictions: `docs/architecture/k013/CONTRADICTIONS.md`.

## Layout
- `docs/architecture/README.md` — entry point and version status table.
- `docs/architecture/v0.2/` — approved archive + `MANIFEST.md` (hashes).
- `docs/architecture/v0.3-proposed/` — owner package as delivered (without its `v0.2_ORIGINAL_READONLY/` copy, which is byte-identical to `v0.2/`) + `MANIFEST.md`.
- `docs/architecture/k013/` — matrix, contradictions, UML impact, steering proposal, evidence audit.
- `docs/architecture/uml/proposed-v0.3/` — 5 draft diagrams + README.

## Checks
- `scripts/uml-check.ts`: new `checkProposedUml` (lint, `PROPOSED` marker, stereotype on every element, real `/api/*`, `modules/*`, and tables for `<<implemented>>` classes); doc-link check over all new documents.
- `tests/docs/architecture-package.test.ts`: manifest hashes; version status; steering does not declare v0.3 in force; gate and pipeline text; evidence fields for specs ≥ K-013; hooks not claimed; draft checker positive and negative cases.

## Rejected
- Keeping the duplicate `v0.2_ORIGINAL_READONLY/` inside v0.3: two copies of the same archive; identity is recorded by hash instead.
- Rewriting steering to v0.3 now: v0.3 is not approved (README item 1).
- Retro-writing specs or build-log entries for K-002…K-008: would fabricate evidence.
- Editing baseline diagrams: code did not change.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | code unchanged; v0.3 draft in `proposed-v0.3/component-v0.3.puml` |
| domain | none | no table change; draft in `proposed-v0.3/domain-v0.3.puml` |
| sequence-intake-to-report | none | path unchanged; drafts `sequence-v0.3-*.puml` |
| state-case | none | no status change |
| state-evidence | none | evidence lifecycle unchanged |
