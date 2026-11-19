# Kiro Crew field report — Your Little Engineer

Running log of significant problems met while building Your Little Engineer with Kiro Crew, and of the ways they were solved.
Written by the Kiro Crew coordinator agent; facts are separated from assumptions. One entry per significant case
(architecture violation, ignored guidance, rejected functionality coming back, a non-working published version shown to the
owner, loss of context or decisions, Crew/tool interaction problems, missing evidence). Small bugs are not recorded here.

Entry format: **Requirement -> Instruction -> Actual Result -> Evidence -> Impact -> Correction -> Prevention.**
IDs: `KCF-001`, `KCF-002`, … in order.

| ID | Date | Task | Title | Status |
|---|---|---|---|---|
| KCF-001 | 2026-11-19 | K-018 | Failure to enforce approved architecture during UI implementation | corrected in K-018 rework 3, awaiting owner acceptance |

---

## KCF-001 — Failure to enforce approved architecture during UI implementation

- **Date:** 19 November 2026 (rejected version published 2026-11-19/20 local time).
- **Task:** K-018 Field Notebook UI (initial build + reworks 1 and 2).
- **Crew session:** `chat-2-1794408326` (Kiro Crew dashboard, agent `kirocrew`, coordinator role, no sub-agents, no hooks).
- **Rejected deployment:** `dpl_3k7Xd85pUZ531wAVXpYG4AMDVxEX`, https://kiro-property-intelligence-75jevzxiq-oikua66.vercel.app (Vercel Preview of local commit `f5feaca`). Earlier K-018 deployments with the same start screen: `dpl_HoSmH4cXLf5biAXwRyL2emuz5uW3`, `dpl_VZCuZHDZXHushP5QKj4CdshT1BBX`, `dpl_2KQzDD4ZvGz9jxLQVp1cPG9LtLAP`.
- **Owner's reason (via MASTER, K-018 rework 3):** the published version violates the approved architecture: the main screen offers two large demo buttons instead of the one research entry.

### Requirement (approved documents)
| Document § | Requirement |
|---|---|
| `docs/architecture/v0.3/APPROVAL.md`, Q1 | the separate Demo API is **not** the main user entry; the main entry is the account and the normal intake |
| `v0.3/01_PRODUCT_AND_SCOPE.md` §3 (C-02/C-03) | prepared apartment and house sets are **examples of input materials**, not a choice of type or mode |
| `v0.3/01_PRODUCT_AND_SCOPE.md` §4 p.1, p.3, p.6 | sign-in and "New research"; Explore property with automatic `PropertyTypeClassifier`; type defined by the system, no mandatory mode choice |
| `v0.3/03_ARCHITECTURE.md` «Слои доступа» | prepared materials live in the intake entry and are shown as an example material |
| `v0.3/04_DESIGN_BRIEF_FOR_CLAUDE.md` screen 4 and «Приёмка» | New research from the user's documents; the two prepared sets are loaded the normal way; **no "house / apartment" choice on the screen**; acceptance: a new object without house/apartment choice |
| `v0.3/02_HACKATHON_COMPLIANCE.md` | the sets are ordinary source documents; type detected automatically; own materials can be uploaded |
| `v0.3/09_V02_V03_TRACEABILITY_FULL.md` P10, P13, A06, D05, §«не публиковать K-012b как окончательный вход» | no manual apartment/house switch; main screen = normal object adding; K-012b is not the final entry |

### Instruction
- Steering `.kiro/steering/development-pipeline.md` «MANDATORY — DOCUMENT CONFORMITY GATE»: read v0.3 01–10 and APPROVAL, output the conformity table, report CONFLICT instead of implementing.
- MASTER K-018: "Не делать обязательный выбор квартиры/дома."

### Actual result
- **Observed on the published Preview:** sign-in is not available there (no mailer/O1, migrations K-016/K-017 not applied), so the page shows its fallback start screen. That screen showed a short demo note and **two large primary buttons** "Open the demo house" / "Open the demo apartment" (`data-demo=house|apartment`), i.e. the K-012b Demo API as the main entry and a de-facto house/apartment choice. Screenshot (unchanged, SHA-256 `0d3f08ce…5372ad`): `.kiro/evidence/runs/K-018/kcf-001/rejected-start-he-dpl_3k7Xd85pUZ531wAVXpYG4AMDVxEX.png`.
- **What the K-018 gate recorded:** `.kiro/specs/k018-field-notebook-ui/design.md` row "No apartment/house choice; no fake AI | v0.3 01 §8a, C-03; K-017 | materials view, analysis card | unchanged behaviour, new look | **OK**". The row was checked against the signed-in materials view only. The fallback start screen was not listed in the gate.
- **What was read and what was not applied (facts from this session):** the v0.3 documents, APPROVAL Q1 and steering were read and cited (K-015…K-018 specs). The K-018 run note itself described the published start as "the temporary K-012b sample start (Q1)" and reported it as a limitation, not as a conflict — so Q1 was known and cited but not applied to that screen. The same screen was screenshotted in reworks 1 and 2 (`screens/he-*`, `published/he-p02-start-he.png`) and not flagged.
- **Test that encoded the violation:** `tests/modules/account/ui.test.ts` (K-016, `8f0b351`) required "demo buttons when accounts are off"; it passed, so green tests confirmed the wrong behaviour.

### Evidence
Specs `.kiro/specs/k016-accounts-portfolios/`, `.kiro/specs/k018-field-notebook-ui/`; build-log K-016 line "demo buttons only when sign-in is not available"; run note `.kiro/evidence/runs/K-018/RUN.md`; commits `be93778` (K-012b demo start), `8f0b351` (K-016 fallback kept), `c2ec881`/`98651c4`/`ef31f81`/`f5feaca` (K-018 versions with the same fallback); screenshot above.

### Impact
Owner rejected K-018 three times in a row (Hebrew, stored language, entry). The published product showed the opposite of an approved decision (C-03, Q1) to the owner.

### Assumed mechanism (not proven)
1. The conformity gate was a requirement → document table without a column for the concrete screen and access mode, so "materials view: OK" covered the requirement while another screen (no-account fallback) violated it.
2. The fallback was treated as "temporary, known limitation" since K-016; repeating that wording in later run notes turned a conflict into an accepted state (context carried forward without re-checking).
3. Existing tests were taken as a safety net, but one test asserted the forbidden behaviour.

### Correction (K-018 rework 3, commit `efcb18b`)
- The start screen without an account is the one research screen (text / PDF / photos / link, "Analyse"); no demo buttons, no type choice; header text neutral ("Property walk-through").
- Prepared materials are one collapsed secondary section "No materials of your own? Try an example"; they run through the server intake, the system detects the type.
- Links: "the link is kept, but the page is not opened or read".
- Without an account own materials are not stored and the page says why (sign-in not connected here).
- The test that required demo buttons was replaced; new acceptance test `tests/modules/materials/entry.test.ts` (AC-E1…E4) in EN/RU/SR/HE.

### Prevention
- `docs/architecture/DEVELOPMENT_PIPELINE.md` step 0a and steering: user-facing specs carry a table `| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |`, checked for **every access mode** of the published app; a row without a published check is not done; tests must not encode forbidden behaviour.
- `tests/docs/architecture-package.test.ts` fails for specs from K-018 on without that table.
- This log: each significant case gets a KCF entry.

### What worked
- Driving the real published page (WebKit + Vercel automation bypass, owner-approved) found defects that HTTP 200 / READY did not show (KCF context: K-018 rework 2 found HTTP 500 on seller questions).
- Keeping exact document references in the spec made the root cause traceable in minutes.
