# Architecture package v0.3 rev1 (K-014 reconciliation) — PROPOSED / НЕ УТВЕРЖДЕНО

> **HISTORY (K-015, 2026-11-19):** this candidate was APPROVED by the owner and activated as [../v0.3/](../v0.3/MANIFEST.md). The files in this folder are kept unchanged as the approved candidate (hashes in [../v0.3/APPROVAL.md](../v0.3/APPROVAL.md)); their PROPOSED banners describe the state before approval. Use [../v0.3/](../v0.3/MANIFEST.md) as the source of truth.

Status at the time of K-014: **PROPOSED — approval candidate**. Not binding. The approved baseline was [v0.2](../v0.2/MANIFEST.md) until the owner explicitly approved v0.3.

- rev0 — owner original, unchanged, hashes: [rev0-owner/MANIFEST.md](rev0-owner/MANIFEST.md).
- rev1 — this folder: rev0 + K-014 changes. Every change is marked `K-014` and carries a basis label:
  `[V02 §]` approved v0.2 · `[OWN rev0 §]` owner proposal · `[MST K-014 C-xx]` MASTER decision from the K-014 task (proposed basis, not approval) · `[REPO]` rule in force in the repository · `[FACT]` observed code/git state.
- Diff rev0 → rev1: `git diff --no-index docs/architecture/v0.3-proposed/rev0-owner docs/architecture/v0.3-proposed` (only `.md` files besides MANIFEST).

| File | rev1 change |
|---|---|
| README.md | revision, C-01, C-02/C-03 layers, C-12 language, read order with 10, facts at K-014 |
| 01_PRODUCT_AND_SCOPE.md | G-01, C-03, C-04 scope table, §5 four search/B2B blocks, G-09, C-08 entities, M12 roadmap (G-08/C-06) |
| 02_HACKATHON_COMPLIANCE.md | G-04 judging criteria, C-10 evidence classes, C-12 English materials |
| 03_ARCHITECTURE.md | C-02 three layers, C-05 abuse protection, G-02 upload limit, G-03 portability, G-05 judge data reset, C-07, C-08 matching, C-09 |
| 04_DESIGN_BRIEF_FOR_CLAUDE.md | G-06 splash, G-07 states, C-03 no type choice, G-01 voice note |
| 05_EXECUTION_AND_ACCEPTANCE.md | C-01 order, C-04 reference, pipeline matches steering |
| 06_LEGAL_AND_PRIVACY.md | §10 completeness and open items (K-014 §4) |
| 07_KIRO_CREW_EVIDENCE_AND_TASK_STANDARD.md | C-10 evidence classes, facts at K-014 |
| 08_CHANGE_CONTROL_AND_TRACEABILITY.md | K-014 rows, approval procedure for rev1 |
| 09_V02_V03_TRACEABILITY_FULL.md | section K: G-01…G-10; section L: C-01…C-12 |
| 10_GLOSSARY_AND_MODULE_MAP.md | new: glossary (K-014 §6), M0–M12 map (C-11) |

Repository-side reviews: [K-013](../k013/README.md), [K-014](../k014/README.md).
