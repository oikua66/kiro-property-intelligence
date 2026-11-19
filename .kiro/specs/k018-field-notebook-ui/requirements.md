# K-018 Requirements — Field Notebook v0.1 integration

1. THE page SHALL use the Field Notebook tokens (paper, ink, blue pen, safety orange, marker), IBM Plex Sans/Mono and Caveat, 2 px ink borders, dashed rules and the grid paper background.
2. THE Little Engineer character SHALL accompany the guide bubbles with a pose per screen (greet, guide, thinking, caution, done, empty).
3. Inside a case THE page SHALL show a bottom tab bar Overview · Look at · Questions · Report · Properties; the current tab is marked (`aria-current=page`).
4. Evidence/status marks SHALL show a shape plus a word (confirmed, claimed, inferred, unknown / not confirmed).
5. Primary actions SHALL be ≥ 52 px high, other targets ≥ 44 px; status tiles 2 columns below 640 px; no horizontal scrolling at 375 px.
6. All screens (start, sign-in, portfolio, materials, analysis, overview, checklist, item, photos, questions, seller display, report) SHALL keep working with the real APIs of K-009…K-017.
7. Fonts SHALL be served from the app itself (`/fonts/*`), with their OFL licences; no external origin.
8. RU/SR/EN SHALL keep working; Hebrew is not built (stated).
9. THE development pipeline SHALL require a published, executor-verified version and a "View" link; ACCEPTED only after the owner confirms; otherwise REWORK REQUIRED.
10. THE release SHALL be a Vercel Preview deployment of a local commit; no production change, no git push, no change of secrets.

## Acceptance
| # | Check | Verified by |
|---|---|---|
| AC1 | Page tests (jsdom) of all screens pass with the new markup | `npm test` |
| AC2 | Static page check: tokens, 44/52 px, 640 px breakpoint, fonts, CSP font-src | `tests/modules/inspection-case/checklist.test.ts`, `tests/modules/preview/root.test.ts` |
| AC3 | Mobile screenshots 390 px of key screens | `.kiro/evidence/runs/K-018/` |
| AC4 | Published Preview opens; API flow on the published app works | `RUN.md` (vercel curl) |
| AC5 | Owner opens "View" and confirms | owner |

## Rework 1 (2026-11-19) — MASTER: REWORK REQUIRED, Hebrew missing
Requirement 8 above ("Hebrew is not built") is replaced by R11–R16. Basis: v0.3 01 §4 p.0 (EN/HE/RU/SR, SR Latin/Cyrillic, full RTL for HE), 03 (browser EN/RU/SR/HE RTL), 04 (EN/RU/SR both scripts/HE with real RTL; "RTL is not text-align:right"), 08, 09 P08/D02; design HANDOFF §4, §6, MICROCOPY.

11. THE page SHALL offer HE next to RU/SR/EN and SHALL translate every UI string to Hebrew (no English stand-ins); `<html lang dir>` follows the UI language.
12. IN Hebrew THE layout SHALL be RTL with logical properties: navigation, tabs, buttons, fields and icons in mirrored positions; directional chevrons mirrored, camera/check/warning/question icons and numbers not mirrored; character mirrored; bubble corner mirrored; no letter-spacing or uppercase; IBM Plex Sans Hebrew (self-hosted, OFL) for text and the hand-written bubble.
13. Mixed text (Hebrew + numbers, addresses, Latin, e-mails, ids, quotes) SHALL keep each part's direction (isolates, `dir=ltr` for e-mail/URL inputs, `dir=auto`/`lang` for seller texts).
14. Generated texts SHALL be shown in the UI language: checklist items and guidance, engineer phrases, analysis results ("What we learned"), errors; stored data stays as given (no change of contracts or stored English overview).
15. THE HTML and PDF reports SHALL be complete in Hebrew (and RU/SR), with RTL layout; the PDF uses a font with Hebrew glyphs.
16. Other Field Notebook HANDOFF items in K-018 scope SHALL be checked and fixed (save state, note autosave, radio status tiles, filters, critical marks, photo remove, seller display "larger text", focus on route change, desktop sidebar, SR Cyrillic UI, first-run splash, overview order).

| # | Check | Verified by |
|---|---|---|
| AC6 | Hebrew dictionaries complete; RTL rules present | `tests/modules/report/hebrew-rtl.test.ts` |
| AC7 | Checklist/phrases/overview/report have no English template text in HE/RU/SR | `tests/modules/report/hebrew-rtl.test.ts` |
| AC8 | Hebrew PDF renders, reproducible; bidi ordering unit tests | `tests/modules/report/hebrew-rtl.test.ts` |
| AC9 | Hebrew mobile screenshots and Hebrew PDF pages | `.kiro/evidence/runs/K-018/screens/he-*` |
| AC10 | Published Preview with the rework; owner opens "View" | `RUN.md`, owner |
