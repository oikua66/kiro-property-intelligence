# Integration readiness — status at 1144c28 (2026-11-18)

None of these steps were executed in K-011. Each needs MASTER approval where marked.

| # | Item | State | Next action | Approval |
|---|---|---|---|---|
| 1 | Local commits not pushed | `ee623ea` (K-006b), `9e1b260` (K-008), `6ec0ded` (K-009), `1144c28` (K-010) + K-011; remote at `dffb458` | `git push origin feat/k-002-neon` (fast-forward) | yes |
| 2 | K-006b migration | `infra/database/neon/20261111050000_seller_translations_v0_1.sql` not applied; Preview with K-006b code fails to list questions | `npm run neon:test-migrate` on development, then `npm run test:live` | yes |
| 3 | K-009 intake live check | tested on pg-mem only | live test: create from fixtures on development, read overview, seed checklist | yes |
| 4 | K-010 HTML/PDF live check | tested offline only | live: report from a real development case; on Preview: open HTML, download PDF | yes |
| 5 | K-008b S3 credentials | no `S3_*` values anywhere; adapter tested with mocks | owner creates a key limited to `kiro-property-intelligence/development/*` and puts it in `.env.k002` | yes |
| 6 | Vercel packaging of PDF deps | `pdfkit` and `dejavu-fonts-ttf` read files from `node_modules` at runtime | confirm Preview build traces these files (open `/api/report?format=pdf`); if not, add `includeFiles` in Vercel config | deploy: yes |
| 7 | Design asset licensing | `docs/design/` untracked; character/illustrations "all rights reserved" until decided; fonts OFL | choose code licence (`LICENSE`) and asset licence (e.g. CC BY 4.0); then commit the package without the 9 MB font folder or with OFL texts | yes |
| 8 | Repository licence + README | no `LICENSE`; README describes old P0 | add licence, rewrite README (real features, install, Kiro use) | yes (licence choice) |
| 9 | Demo deployment | Preview behind Vercel Authentication; `CASE_API_TOKEN` server token needed to start | decide judge access (public demo or test credentials), demo seeding, keep it free until 2027-01-29 | yes |
| 10 | Hackathon submission | not started | public repo, English Devpost text, < 3 min public YouTube video, Kiro write-up, deadline 2026-12-04 | yes |
| 11 | Endpoint guard for demo DB | only Neon development endpoint is allowed | decide the demo database and extend the policy in code | yes |
| 12 | Evidence cleanup | `sweep()` is never scheduled | decide manual run or a schedule with dry-run log | yes |
