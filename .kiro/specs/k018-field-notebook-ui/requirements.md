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
