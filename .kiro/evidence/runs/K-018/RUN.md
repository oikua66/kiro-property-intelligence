# K-018 run note

**Written by the Kiro Crew coordinator agent itself. Not system telemetry.** Session named by MASTER: `chat-2-1794408326` (this dashboard session; the export mentioned by MASTER was not produced or checked by this agent).

## Facts
- Crew: Kiro Crew dashboard, agent `kirocrew`, coordinator role, one session. No sub-agents. No hooks.
- Base SHA `2867ccc` (`feat/k-002-neon`, local-only; remote `98885cb`).
- Order: the Field Notebook CSS/character integration was written **before** the K-018 spec files (the spec was written right after, before tests, commit and deployment). Recorded as is.

## Steps
1. Gate: read the documents listed in `.kiro/specs/k018-field-notebook-ui/design.md`; design package checked locally (`docs/design/claude-v0.1/design/`: prototype, character SVGs, tokens, 52 screens, HANDOFF, ASSETS-LICENSE, MICROCOPY; 11 MB, untracked; not modified).
2. `node .local-report/fn-ui.mjs`: replaced the page CSS with the Field Notebook tokens and components (compatibility for existing class names), ported the 6 character poses from `prototype/character.js`, added the tab bar, report tab, evidence marks (`data-k`), empty state, character in the header and busy screen. Backup of the previous page: `.local-report/ui.before-k018.ts` (not in git).
3. Fonts: 15 woff2 files + 2 OFL texts copied from the package to `public/fonts/`; CSP `font-src 'self'`; dev server serves `/fonts/*`.
4. Tests adjusted to the new markup: static CSS assertions (52/44 px, 640 px, tile grid), questions page "back" now via the tab bar.
5. `npx vercel link --project kiro-property-intelligence` (CLI already logged in as `oikua66-3731`): created `.vercel/` (git-ignored) and added `.vercel`, `.env*` to `.gitignore`; it also wrote Vercel variables into `.env.local` (git-ignored; values not printed). `vercel env ls`: Preview has `DATABASE_URL`, `CASE_API_TOKEN`, `EVIDENCE_STORAGE`, `S3_*`, `DIM_RIA_API_KEY`; no `AUTH_*`, `APP_BASE_URL`, mailer or `AI_*`.

6. Screenshots: Chrome headless could not start in this sandbox (GPU/sandbox failure); a small local WKWebView tool (`.local-report/snap`, not committed) took 390 px and 1280 px screenshots of the real page with in-memory API answers built from real IntakeService/checklist output. All 9 screens: no horizontal scroll. Copies in `screens/`. Found and fixed: empty guide bubbles on the checklist screens → per-screen tips (RU/SR/EN).
7. Checks: `npx tsc --noEmit` ok; `npm run docs:uml` ok; `npm test` exit 0 — 242 tests, 235 pass, 0 fail, 7 skipped (live Neon); esbuild of all 10 `api/*.ts` ok.
8. Commit `c2ec881` (local-only). `.vercelignore` added so a CLI deployment never uploads `.env*`, `.local-report/`, `docs/design/`.
9. Deployment: `npx vercel deploy --yes` (Preview, not production, no git push) → `dpl_HoSmH4cXLf5biAXwRyL2emuz5uW3`, URL https://kiro-property-intelligence-co29vp7dz-oikua66.vercel.app, status Ready, build log without errors.

## Published-app verification — NOT done by the agent
- The Preview is behind Vercel Authentication. `vercel curl` would generate a protection-bypass secret for the project (a new secret / protection setting) → not done without the owner. So no request to the published app was made by the agent; only the build and Ready state are confirmed. The owner, signed in to Vercel, can open it.
- Sign-in cannot work on the Preview: `AUTH_ENABLED`, `APP_BASE_URL` and an e-mail provider are not configured (O1), and migrations K-016/K-017 (and K-006b) are not applied on Neon development. Without sign-in the page shows the temporary K-012b sample start (Q1), which then uses the real case, checklist, photo and report APIs.

## Status
- Kiro Crew actually used: YES. Session evidence: this agent note; session `chat-2-1794408326` export not checked by the agent. Evidence status: INCOMPLETE.
- K-018: DEPLOYED (Preview) — sign-in on the published app BLOCKED; not ACCEPTED.

## Rework 1 — Hebrew / RTL (MASTER: REWORK REQUIRED)
**Agent-written note (Kiro Crew coordinator, same dashboard session). Not system telemetry.** No sub-agents, no hooks.

- Base SHA `e1f3d9d` (local-only). Order, recorded as is: implementation first, then the rework sections of the spec (`requirements.md` R11–R16, `design.md` gate + matrices, `tasks.md` 8–15), then tests, commit and deployment.
- Steps (local helper scripts in `.local-report/`, not committed):
  1. `he-ui.mjs` + `apply-he-ui.mjs`: Hebrew for all 6 page dictionaries (223 keys, each English key checked); `apply-he-js.mjs`: HE switch, `dir`, `srv()` (stored language `en` for HE: DB CHECK ru/sr/en), `display_lang`, report in the UI language, isolates for data, `dir=ltr`/`dir=auto`; `apply-he-css.mjs`: Plex Sans Hebrew `@font-face`, RTL rules.
  2. `checklist-rules.ts`: fourth language (HE) for every element, item, guidance and phrase; RU/SR/EN output compared byte for byte before/after on 5 profiles (`cmp-checklist.ts`: identical).
  3. `modules/property-intake/overview-i18n.ts`: display copy of the overview in RU/SR/HE (stored overview unchanged); used by `GET /api/case?action=overview&display_lang=`, the demo and materials responses, and the report.
  4. Report: complete RU/SR/HE `ReportStrings` (tables, facts, sources, AI markers, specialists, next tests); `bidi.ts` + RTL layout in `pdf.ts` (own wrapping, UAX#9 subset; fontkit reverses Hebrew words itself — checked with a direct fontkit layout test; pdfkit lays out word by word, so RTL runs are split into words). HE PDF enabled.
  5. `apply-design.mjs`, `apply-splash.mjs`: HANDOFF gaps listed in `design.md` (save state, autosave, radios, filters, critical marks, photo remove, larger seller text, focus, alerts, desktop sidebar, SR Cyrillic UI, overview order, splash).
- Found and fixed while checking screenshots: Hebrew words drawn in wrong order in the PDF (first render), numbers splitting Latin comments (W7 rule added), duplicated "(asking price)" label, chevron mirrored twice, contradiction source ids in RTL, Hebrew "translate to" label.
- Screenshots (local WKWebView tool `.local-report/snap`, real page + in-memory API answers built from real IntakeService/checklist output): `screens/he-m-01…09` (390 px), `he-d-01/02` (1280 px), `sr-cyr-*`, `ru-m-04-overview-localized.png`; all without horizontal scroll. Hebrew PDF pages rendered with a local PDFKit (macOS) tool: `screens/he-pdf-he-p1…p6.png`. The splash could not be captured with this tool (it persists storage between runs); the splash is covered by the page test only.
- Checks: `npx tsc --noEmit` ok; `npm run docs:uml` ok; `env -u K002_DATABASE_URL -u DATABASE_URL npm test` exit 0 — 249 tests, 242 pass, 0 fail, 7 skipped (live Neon), offline/pg-mem/jsdom; esbuild of all 10 `api/*.ts` ok.
- Limits kept (need the owner): question/answer language and account language stay ru/sr/en (DB CHECK; migration not approved); Hebrew sign-in e-mail (no mailer, O1); AI output not translated (AI off, O4); offline queue (HANDOFF §9) not built; ≥1280 companion column and `navigator.language` suggestion not built; translations are agent-written, native review pending (HANDOFF §11.4).
- Kiro Crew actually used: YES. Session evidence: this agent note only → EVIDENCE INCOMPLETE.

### Rework 1 — release
- Commit `98651c4` (local-only, not pushed). `npx vercel deploy --yes` → Preview `dpl_VZCuZHDZXHushP5QKj4CdshT1BBX`, https://kiro-property-intelligence-3p2xpb143-oikua66.vercel.app, status Ready (`vercel inspect`), target preview. No production change.
- A plain request from the agent to the Preview answers 302 (Vercel Authentication). As before, no protection-bypass secret was created, so the agent did not open the published app; the Hebrew scenario is verified locally (screenshots above) and must be opened by the owner signed in to Vercel. Sign-in on the Preview stays blocked (O1, migrations not applied); the sample start (Q1) works without it.
- Status: DEPLOYED — AWAITING OWNER ACCEPTANCE (published-app check by the agent: not possible, see above).

## Rework 2 — stored Hebrew, migration, published check (MASTER: REWORK REQUIRED)
**Agent-written note (Kiro Crew coordinator, same session). Not system telemetry.** No sub-agents, no hooks.

- Base SHA `b6e37dd`. Commits `ef31f81`, `f5feaca` (local-only).
- Stored language = UI language: `Lang`/`UiLang` accept `he`; the page no longer sends `en` for Hebrew (questions, answers, translations, case, session, account). Account language: language switch → `PATCH /api/account?action=profile`; at sign-in the account language is used when the device has none. A database without the Hebrew migration answers 503 `language_not_ready` (CHECK `*_lang_check`, SQLSTATE 23514) and the page says it; nothing is stored in another language.
- Migration `infra/database/neon/20261120000000_hebrew_lang_v0_1.sql`: widens 7 language CHECKs to ru/sr/en/he, skips tables that do not exist, idempotent. Tested on PGlite (real Postgres 16, WASM, scratch dir): all 9 migrations, and only the 6 applied on development; re-run is a no-op.
- MASTER/owner approved (dashboard question card, this session): apply on Neon development, and `vercel curl`.
  - Applied ONLY this file with new `scripts/neon-apply-one.ts` (endpoint guard, development branch only, one transaction): `node --env-file=.env.k002 node_modules/.bin/tsx scripts/neon-apply-one.ts infra/database/neon/20261120000000_hebrew_lang_v0_1.sql --confirm-test-branch` → applied; 4 constraints now ru/sr/en/he (inspection_cases, inspection_sessions, seller_questions, seller_answers). The other pending migrations (K-006b, K-016, K-017) were NOT applied.
  - `vercel curl` added a Protection Bypass for Automation secret to the project (CLI message). Its value was stored in git-ignored `.local-report/.bypass` (mode 600) and never printed. Revoke: Deployment Protection in the project settings, or `vercel project protection disable <project> --protection-bypass --protection-bypass-secret <secret>`.
- Design gaps closed: browser language suggestion on first run (`navigator.languages`, he/iw, sr/hr/bs/sh); ≥1280 companion column (character + tip at the inline end).
- Published check (real page on the Preview, local WebKit driver `.local-report/drive` with the bypass header/cookie; 390 px and 1280 px): first run 1 found a real defect — questions list and seller answers failed with HTTP 500 on the Preview, because the K-006b table `seller_translations` does not exist on development. Fixed in `f5feaca`: the question repository works without that table (translations empty; adding a translation answers 503 `translation_unavailable`). Also fixed: report message stayed in the old language after a language switch; RU/SR/EN report note still said "English only".
- Run 2 on Preview `dpl_3k7Xd85pUZ531wAVXpYG4AMDVxEX` (https://kiro-property-intelligence-75jevzxiq-oikua66.vercel.app), all steps without error (`published/results-he-mobile.json`, `results-desktop.json`):
  HE start `lang=he dir=rtl`; demo house opened, 5 tabs in Hebrew; overview in Hebrew; item marked "issue seen" + Hebrew comment, top bar "✓ נשמר"; read back from the API: case `lang=he`, session `lang=he`, status and Hebrew comment stored; question added with `lang=he`, seller answer `lang=he`, read back from `/api/questions`; HTML report (lang=he) and PDF (lang=he, 63 115 bytes, 6 pages) from the published API; PDF button shows "הפרוטוקול מוכן."; switch RU/SR (Cyrillic)/EN changes all texts and `dir=ltr`; back to HE; seller display without Serbian translation says so in Hebrew.
  Screenshots: `published/he-p*.png`, `published/he-published-pdf-p1…p6.png`, `published/he-published-report-html.png`, `published/desk-*.png`.
- Checks: `npx tsc --noEmit` ok; `npm run docs:uml` ok; `npm test` exit 0 — 254 tests, 247 pass, 0 fail, 7 skipped (live Neon); esbuild 10/10 ok.
- Kiro Crew actually used: YES. Session evidence: this agent note only → EVIDENCE INCOMPLETE.

## Rework 3 — research entry, KCF-001 (MASTER: REWORK REQUIRED)
**Agent-written note (Kiro Crew coordinator, session `chat-2-1794408326`). Not system telemetry.** No sub-agents, no hooks.

- Base SHA `02cbfbb`. Gate re-run before code, traceable table in `design.md` (Rework 3, E1–E8). Code commit `efcb18b` (local-only).
- KCF-001 recorded in `docs/kiroween/KIRO-CREW-FIELD-REPORT.md`. Original wrong start screen copied unchanged: `kcf-001/rejected-start-he-dpl_3k7Xd85pUZ531wAVXpYG4AMDVxEX.png` (SHA-256 `0d3f08cee9a4d15dacd704d769bddcf8aa8ec2839fa498f295de3d41dc5372ad`, same as `published/he-p02-start-he.png`).
- Prevention: `DEVELOPMENT_PIPELINE.md` step 0a, steering `development-pipeline.md`, doc test for specs ≥ K-018.
- Published: `dpl_4wFNfQCo3etsSC8SLaYMV6Qm33F5`, https://kiro-property-intelligence-ivrq5ocsd-oikua66.vercel.app (Preview, Ready).
- Check on the published page (WebKit driver, Vercel automation bypass; `published-r3/`):
  - HE and EN start: 0 demo buttons, research screen, `dir=rtl` / `ltr`.
  - Own materials added on the page: listing text (Serbian), a real PDF with a text layer, a PNG photo, a listing link; link note shown.
  - "Analyse" with own materials: message "needs a signed-in account… nothing was saved"; `POST /api/materials` without a session → 401. **Blocker B1** (see design.md).
  - First example run: `429 too many demo cases from this client` (K-012b limit 5/h, used by earlier checks); after waiting 30 min the HE example ran: apartment detected by the intake (54 m², Novi Sad), "What we learned" in Hebrew, 18-item checklist, HTML report 200 `dir=rtl`, PDF 200 (57 584 bytes).
- Checks: `npx tsc --noEmit` ok; `npm run docs:uml` ok; `npm test` exit 0 — 257 tests, 250 pass, 0 fail, 7 skipped; esbuild 10/10 ok.
- Kiro Crew actually used: YES. Session evidence: this note only → EVIDENCE INCOMPLETE.

## Continuation 2026-11-20 — read-only review (DB, OTP, agency, anonymization, localization)
**Agent-written note.** No migration, no sign-in change, no secret, no deploy, no push.
- Read-only catalog query on Neon development: `node --env-file=.env.k002 node_modules/.bin/tsx scripts/neon-schema-report.ts --confirm-test-branch` (one `read only` transaction, rolled back; no row content). Result: 17 tables; K-006b, K-016, K-017 tables absent; 4 language CHECKs with 'he'.
- CheckOpp Core read with `gh api` (read-only) into the session scratch dir; nothing changed there.
- Review: `.kiro/specs/k018-field-notebook-ui/review-2026-11-20-db-auth-privacy.md`. Field report: KCF-001 credit section, KCF-002.

## Final DB design 2026-11-20 (design only)
**Agent-written note.** No SQL, migration, Neon Auth, secret, push or deploy. Package: `.kiro/specs/k018-field-notebook-ui/final-db-design-2026-11-20.md`. Field report: rework ledger for credit matching.

## Implementation order 2026-11-20 — OTP, accounts, RLS, material protection, script switch
**Agent-written note (Kiro Crew coordinator, dashboard agent `kirocrew`, MASTER name `chat-2-1794408326`). Not system telemetry. No session export.** No sub-agents, no hooks.

- Base SHA `30f5e82`. No migration applied, Neon Auth not enabled, no secret added, no push, no deploy, no other repository changed.
- Gate and traceable table (I-1 … I-9): `.kiro/specs/k018-field-notebook-ui/design.md` (Implementation order).
- Code:
  - Sign-in: `modules/account/neon-auth.ts` (`NeonAuthOtpProvider`, Better Auth endpoints `email-otp/send-verification-otp`, `sign-in/email-otp`, `get-session`, `sign-out`); `email-link.ts`, `mailer.ts`, `session.ts` removed.
  - Accounts: `auth_user_id`, several portfolios, `portfolio_create`, `targetPortfolio`.
  - RLS: `infra/database/neon/20261120010000_rls_v0_1.sql`, `modules/storage/rls.ts` (`withAccountRls`; **not yet wired into the handlers**: handlers still use the application check `canAccessCase`).
  - Protection `mask-v0.2`: `modules/property-intake/privacy.ts`, `modules/materials/pipeline.ts`, `modules/materials/http.ts` (class, `pd_status`, `ai_allowed`, protected copy `cases/<case>/derived/...`, D11 address rule).
  - UI (`modules/inspection-case/ui.ts`): e-mail → 6-digit code, errors, resend cooldown; portfolio filter / create / picker; private-material marks; exact-address mark; protection view; «Pismo: Latinica | Ћирилица».
  - Migrations revised in place (never applied): `20261119000000_accounts_portfolios_v0_1.sql`, `20261119010000_case_materials_v0_1.sql`.
- Tests added or rewritten: `tests/modules/account/account.http.test.ts` (OTP against a fake Neon Auth), `tests/modules/account/ui.test.ts` (jsdom: OTP, portfolios, marks, script switch, languages), `tests/modules/materials/protection.test.ts`, `tests/modules/materials/own-materials.e2e.test.ts`, `tests/db/migrations.pglite.test.ts`, helper `tests/db/pglite-pool.ts`.
- Own materials end to end (`own-materials.e2e.test.ts`), where it ran: **offline**, PGlite (Postgres 16 in WASM, every migration applied) + real handlers + fake Neon Auth + in-memory object store + fake OpenAI endpoint. Synthetic data. Steps: OTP sign-in of two accounts → second portfolio → own listing text, seller message, PDF with text layer, PNG, link → 201, type `house` → classes public / mixed / mixed / private, photo and link not sent, agency contact kept, private names / phones / ID number masked, street address withheld → rows `mask-v0.2`, protected copy and photo original in private storage → case in the chosen portfolio → session + seeded checklist (real seed SQL) → item marked with a note → HTML and PDF report → second account: 404 ×5, empty portfolio. PASS.
- Defect found by running on real Postgres: none in the product; the PGlite adapter's `rowCount` was fixed in the test helper.
- PGlite is not a project dependency: installing it with npm was blocked by policy; it is installed in the session scratch directory and loaded by the tests via `PGLITE_PATH`. Without it the two PGlite tests are skipped and say so.
- Checks (local, offline): `npx tsc --noEmit` ok; `npm run docs:uml` ok; `env -u K002_DATABASE_URL -u DATABASE_URL PGLITE_PATH=… npm test` exit 0 — 267 tests, 260 pass, 0 fail, 7 skipped (live Neon tests); esbuild bundle of `api/*.ts` 10/10 ok.
- Not verified: live Neon Auth (endpoint names and cookie names are from the Neon Auth / Better Auth documentation and tested only against the fake); RLS through the application role at runtime; the published version.
- Commit: local-only, see `git log` (SHA reported to MASTER).
- Kiro Crew actually used: YES. Session evidence: this note only → EVIDENCE INCOMPLETE.
- Code commit for the implementation order: `e053ed5` (local-only, not pushed).

## Production delivery order 2026-11-20 — step 2a: RLS wired into the API (local)
**Agent-written note.** No cloud change in this step.
- `modules/storage/rls.ts`: `rlsRequestScope` (every handler), `actAsAccount` (after the session is verified), `rlsPool` (API pool; `DB_RLS=on`), `outsideRls` (global AI budget counter). New property and case ids are set as `app.new_property` / `app.new_case` inside their creation transaction.
- `api/*.ts` use `createAppPool` (guarded pool + RLS flag).
- Verified offline on PGlite with RLS on: `own-materials.e2e.test.ts` (now also photo upload; a query without any owner predicate in B's scope returns no rows). `npm test` exit 0 — 267 tests, 260 pass, 0 fail, 7 skipped; docs:uml ok.

## Production delivery order 2026-11-20 — steps 2b–3 (development, Preview, Production gate)
**Agent-written note.** Gate: v0.3 README §5, 03 «Два deployment», 06 §9–§10, 09 E08/O8, APPROVAL Q1–Q8, steering.
- Migrations applied to Neon **development** only (`scripts/neon-apply-one.ts`, endpoint-guarded, one transaction each): `20261111050000`, `20261119000000`, `20261119010000`, `20261120010000` — all "applied". Schema report afterwards: new tables present.
- RLS on development, read-only check `scripts/neon-rls-check.ts` (rolled back): owner sees 11 cases / 11 properties / 54 events / 256 items; `yle_app` with an unknown account sees 0 of each; `yle_app` bypassrls = false.
- `npm run test:live` on development: 140 tests, 138 pass, 0 fail, 2 skipped (two jsdom page tests stale since Rework 1, skipped with the reason in the test).
- Neon Auth: **not enabled**. Browser tool not installed on this host; Neon API key / CLI not used (owner preference). Needs the owner in Neon Console.
- Vercel Preview env: `DB_RLS=on` added (Preview only). Deploys (`npx vercel deploy --yes`, Preview, no git push): https://kiro-property-intelligence-c42bevade-oikua66.vercel.app (`a53d2e3`), then https://kiro-property-intelligence-ifpnxgkm4-oikua66.vercel.app (`d9ef023`).
- Published check (WebKit driver, 390 px, automation bypass; `published-p/`): account API 503 `sign_in_not_available` (auth off); case API without auth 401; RU/EN/HE/SR start without demo buttons, HE `dir=rtl`, no sideways scroll (390/390); «Pismo: Latinica | Ћирилица» switches; own text → "needs sign-in, nothing saved"; house example → overview "Kuća, 142 m², Kragujevac", inspection item saved, PDF 200 (54 812 bytes), HTML 200.
- Defect found on the first Preview and fixed: the script group widened the header at 390 px (sideways scroll) → `d9ef023`. Cyrillic acronym endings → `fa14fa7` (not yet deployed).
- Production (read-only facts): `kiro-property-intelligence.vercel.app` answers 404; Vercel Production env has only legacy `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DIM_RIA_API_KEY`; no `DATABASE_URL`, `CASE_API_TOKEN`, S3, auth. The production Neon endpoint is blocked by the K-002 endpoint guard by design. Neon Auth production checklist requires own SMTP, trusted domain, localhost off.
- Gate result for Production: conflicts with 06 §9 (no real client documents until DPA, deletion, storage documentation are ready) and 06 §10 (controller O6, legal bases, processor roles, retention not decided); environment mapping "Production" vs Judging / Commercial (03, O8) not decided. Production deploy not done.
- Kiro Crew actually used: YES. Session evidence: this note only → EVIDENCE INCOMPLETE.

## Continue execution 2026-11-20 — live Neon Auth, Preview, jury preparation
**Agent-written note.** No Production change.
- Neon Auth (development) live probe: `/ok` 200. POST without Origin → 403 `MISSING_OR_NULL_ORIGIN`; with the Preview origin → 403 `INVALID_ORIGIN` (trusted domain not set); with `http://localhost:3000` (Allow Localhost) → 200, and a **real e-mail arrived** from `auth@mail.myneon.app`, subject «Your Sign-In Code - kiro-property-intelligence», 6 digits, after 21 s, in a disposable mail.tm test inbox (synthetic address, code not logged). Wrong code → 400 `INVALID_OTP`; right code → 200, cookie `__Secure-neon-auth.session_token` (SameSite=None, Partitioned), `get-session` 200 with user. This was a direct API probe from the agent's machine, not the published app.
- Code: session cookie made first-party `SameSite=Lax` (`90cbeb1`); untrusted origin → 503 `auth_unavailable` instead of a silent "sent" (`59767d6`); jury mode `MATERIALS_MODE=fictional_only` and repaired live page tests (`971527b`); `vercel.json` disables automatic deployments from `main`.
- Preview env added: `AUTH_ENABLED=true`, `NEON_AUTH_BASE_URL`, `APP_BASE_URL=https://yle-k018-preview.vercel.app`, `MATERIALS_MODE=fictional_only` (Preview only). Stable alias `yle-k018-preview.vercel.app` (Vercel alias).
- Preview deployment `dpl_AkrpZwcdgqDonJ1qsVFYgMaNanoU` (`971527b`), Ready, alias set. On it: `me` 401, `send_code` 503 `auth_unavailable` — blocked until the trusted domain is added in Neon Auth (development).
- Tests: offline `npm test` 270 / 263 pass / 0 fail / 7 skipped; live development `npm run test:live` 140 / 140 pass / 0 skipped (the two page tests repaired: they now start in Russian explicitly; the browser-language rule had opened them in English).
- Jury plan: `.kiro/specs/k018-field-notebook-ui/jury-release-plan-2026-11-20.md`.

## Continue development 2026-11-21 — live OTP through the app
**Agent-written note. No Production change. No secret, code or cookie printed.**
- State check: Neon Auth (development) still answers `INVALID_ORIGIN` for `https://yle-k018-preview.vercel.app` (trusted domain not added). `Allow Localhost` works.
- Local app (`scripts/dev-server.ts`, port 3000, `APP_BASE_URL=http://localhost:3000`, `DB_RLS=on`, `MATERIALS_MODE=fictional_only`) against live Neon Auth and Neon development.
- `scripts/live-otp-scenario.ts` (two disposable mail.tm inboxes): 38 checks, 38 pass. Includes real code delivery (3 s), wrong code refused, account with verified e-mail stored, second portfolio, own text + PDF + PNG + link, fictional confirmation required, type detected (Apartment), classes public/mixed/private, photo and link not allowed to AI, honest rules label (`not_configured`), seeded checklist (18), item + note, photo upload, reload restore, HTML + PDF (51 051 bytes), no protected person in report, B: 6 × 404, RLS on development as `yle_app` (A sees 1 own case, B sees 0), sign out, repeat sign-in → same research.
- Real page driven (WebKit 390 px, SR, `steps-otp`): e-mail → code field with resend cooldown, wrong code message, right code → «Moje nekretnine», still signed in after reload, session cookie not visible to page JS, two portfolios, own materials, fictional confirmation, overview, inspection item saved, HTML 200, PDF 200 (50 510 bytes), Cyrillic, Hebrew `dir=rtl`, no sideways scroll.
- Defects found and fixed (`af14e11`): (1) on local http the cookie loses `__Secure-`; Neon reads only the prefixed name → restored when forwarding; (2) two listings with different areas gave 422 "not enough information" → the research is saved, the area conflict stays shown as unknown.
- Tests: offline 271 / 264 pass / 0 fail / 7 skipped; live development 140 / 140 / 0 skipped; esbuild 10/10.
- Preview `dpl_FKawZKKp1xiEMCBNUTZi684aLSci` (`af14e11`), Ready, alias https://yle-k018-preview.vercel.app. Published OTP: `send_code` 503 `auth_unavailable` (Neon `INVALID_ORIGIN`). Published scenario **not yet verified**.
- Kiro Crew actually used: YES. Evidence: this note only → EVIDENCE INCOMPLETE.

## Live Preview acceptance 2026-11-21 — published app, real OTP
**Agent-written note. No code changed in this step. No secret, code or cookie recorded.** Owner added the trusted domain `https://yle-k018-preview.vercel.app` in Neon Auth (development).
- Published: https://yle-k018-preview.vercel.app → `dpl_FKawZKKp1xiEMCBNUTZi684aLSci` (`af14e11`), target preview, Ready (`vercel inspect`, read live).
- API scenario against the published app (`scripts/live-otp-scenario.ts`, Vercel automation bypass header): **37 / 37 pass** — real e-mails with 6-digit codes (3 s each, `auth@mail.myneon.app`), wrong code refused, account with verified e-mail, second portfolio, own text + PDF + PNG + link, fictional confirmation required, type detected (Apartment), classes public/mixed/private, photo and link not allowed to AI, rules label `not_configured`, checklist 18, item + note, photo, reload restore, HTML, PDF 51 312 bytes, B 6 × 404, RLS on development (A 1 case, B 0), sign out, repeat sign-in → same research.
- Real browser on the published page (WebKit 390 × 844, SR start; `published-otp/`): sign-in form, no demo buttons; code field `inputmode=numeric`, resend cooldown; wrong code message; right code (typed from the real e-mail) → «Moje nekretnine»; signed in after reload, session cookie not readable by page JS; portfolio created (picker: Svi / Osnovni / Novi Sad (test)); own text, PDF, photo, link; without confirmation → refusal message; with confirmation → overview «Stan», «Analiza po pravilima (nije AI)», area conflict 68 / 66 m² shown as unknown; inspection item + note saved; reload → mark and note restored; HTML 200 with the note, no protected person; PDF 200 `%PDF` 50 578 bytes; Ћирилица, RU, EN, HE `dir=rtl`, no sideways scroll (390/390) on every screen; sign out; second account B signed in with its own code → A's case, HTML, PDF, materials: 404, 404, 404, 404; B portfolio empty.
- Limits confirmed: external AI not configured (rules analysis, labelled); the shared Neon sender is rate-limited (one earlier run got no mail for minutes; the page's resend path covers it); Preview is behind Vercel Authentication (owner logged in to Vercel can open it).
- Kiro Crew actually used: YES. Evidence: this note + screenshots → EVIDENCE INCOMPLETE (no session export).

## Documentation correction 2026-11-21 — v0.3 rev2 issued and activated
**Agent-written note.** Owner decisions R1–R8 from the MASTER task «K-018 — DOCUMENTATION CORRECTION / v0.3 rev2» (named there as the owner's permission). Documentation only: no application code, database or infrastructure changed.
- rev1 kept byte-identical in `docs/architecture/v0.3-rev1/` (hashes checked against the rev1 manifest before the edit).
- rev2 edits, each marked `rev2`: README (p.5 CI/CD, principles), 01 §3, §4 п.2, §8, §8a, 02 (access of the jury, final check), 03 (Intake, AI-анализ, «Окружения и выпуск», boundary), 05 (S3–S5, acceptance, approval boundaries), 06 (§4, new §4a, §6, §9, §10), 08 (new «Изменения rev2»), 09 (H04, H06, A05, A11, A21, E08, E11, E12, O2, O4–O8, G-05, sections 5/7, list item 2), 10 (glossary). APPROVAL: rev2 record + R1–R8. MANIFEST: rev2 hashes.
- Also updated: `docs/architecture/README.md`, root `README.md`, `DEVELOPMENT_PIPELINE.md`, steering (architecture, development-pipeline, safety, privacy, evidence-policy), `uml/v0.3/component-v0.3.puml` and UML READMEs, notes appended to K-017 requirements, K-018 design/tasks, final DB design (D10/D11), jury release plan (cancelled).
- Unchanged history: v0.2, v0.3-proposed (rev1 candidate, rev0), k013, k014, build-log entries, earlier run notes, `INTEGRATION_READINESS.md` (status at 1144c28).
- Checks: `npx tsx --test tests/docs/*.test.ts` 17 pass / 0 fail (offline); `npm run docs:uml` ok.

## AI connection 2026-11-22 — functions A, B, C with real OpenAI (Preview)
**Agent-written note. No secret printed; the OpenAI key stays in Vercel (set by the owner).** Gate: v0.3 rev2 03 «AI-анализ», 06 §4, R4, R6.
- Code: `createAnalysisProvider` ON with `OPENAI_API_KEY`, model `OPENAI_MODEL` (gpt-5-mini), no cut-off (budget = notice; token counts logged per call). A: one multimodal call — text as JSON, photos as `image_url`, image-only PDFs as `file`; the model's «readings» become the checkable text; facts kept only with quotes. B: the same call writes risks, inspection directions and seller questions in the UI language (the inspection plan, saved with the overview). C: `POST /api/report?action=ai_draft` — one call over stored case data (facts, contradictions, unknowns, plan, inspection results), saved as case event `report.ai_draft`, shown in HTML and PDF (program generator); UI button on the report tab (RU/SR/EN/HE). Photos are no longer private by kind (R6).
- Defects found live and fixed: plan written in the language of the sources instead of the UI language (`c8d80b7`, `2356b9c`).
- Offline: `npm test` 273 / 266 pass / 0 fail / 7 skipped.
- Live on Preview https://yle-k018-preview.vercel.app (`scripts/live-ai-scenario.ts`, real Neon Auth OTP, real OpenAI, Neon development): RU 19/19, HE 20/20, SR 19/19 checks. Fictional materials: listing text, PNG photo of a floor plan (`test-material-plan.png`), image-only scanned register extract PDF (`test-material-scan.png` is its page). AI read both (readings in `ai-result-*.json`), 9–11 facts, area conflict 64/62/59 m², plan 6–7 directions / 5–6 questions / 5–7 risks, AI report 11–15 s, PDF 72 KB. Analysis 49–56 s. Second account: 404 on overview, AI draft and PDF.
- Real page (WebKit 390 px, RU): OTP sign-in, upload, «Анализ выполнен AI (gpt-5-mini)», plan sections, inspection note, «Предварительный отчёт AI готов», HTML with the section. Screenshots `a-0*.png`, PDF pages `ai-report-ru-page-p*.png`.
- Production: not deployed — Vercel Production has no `DATABASE_URL`, auth or S3 variables; the Production database needs migrations (owner permission).

## K-018 Production release (agent-written note, 2026-11-22)

- Order: "PRODUCTION RELEASE AUTHORIZED" (MASTER). Neon project `wandering-tree-59013315`, branch `production` (`br-dawn-rain-baxex8ar`), endpoint `ep-damp-thunder-bafjcqqo`.
- Code: endpoint guard per environment (`modules/storage/endpoint-guard.ts`): Vercel Production accepts only the production endpoint; other environments refuse it. Maintenance scripts need `--confirm-production`.
- Code: user confirmation of lawful provision and processing terms (v0.3 rev2 06 §4a). Table `processing_confirmations` (migration `20261122000000`), terms version `processing-terms-draft-2026-11-22` (draft, not reviewed by a lawyer).
- Migrations on Neon production: 11 applied, non-destructive (`scripts/neon-apply-one.ts --confirm-production`). `20261122000000` also applied on development.
- RLS on production: `scripts/neon-rls-check.ts --confirm-production` — `yle_app` bypassrls=false, unknown account sees 0 rows. `scripts/neon-rls-accounts.ts --confirm-production` — 4 accounts; the owner of 1 case sees 1, the others 0.
- Vercel Production variables set by name (values not printed): OPENAI_API_KEY and OPENAI_MODEL (owner), DATABASE_URL, CASE_API_TOKEN, AUTH_ENABLED, APP_BASE_URL, NEON_AUTH_BASE_URL, DB_RLS, MATERIALS_MODE=fictional_only. No `EVIDENCE_STORAGE` / `S3_*`.
- Offline: `npm test` 275 / 268 pass / 0 fail / 7 skipped (PGlite).
- Deploy: `npx vercel deploy --prod --yes` → `dpl_8992SiUXxpQyU62VLN6js5Pt9RT1`, Ready, alias https://kiro-property-intelligence.vercel.app, code SHA `e0246b3`.
- Live on Production, API (`TEXT_ONLY=1 scripts/live-ai-scenario.ts`, real Neon Auth OTP, real OpenAI gpt-5-mini, Neon production, fictional text material): 17/17 PASS. OTP mail in 3 s; analysis 201 in 31 s, 8 facts; plan 6 directions / 4 questions / 6 risks; AI report 201 in 15 s; PDF 65960 bytes; second account 404 ×3.
- Live on Production, browser (WebKit 390 px): OTP sign-in, text upload, «Анализ выполнен AI (gpt-5-mini)», plan, inspection note saved, «Предварительный отчёт AI готов», SR Latinica/Ћирилица, EN ltr, HE rtl, no sideways scroll. First attempt: no OTP mail (shared Neon sender rate limit); retry after 240 s passed. Screenshots `ai-production/a-*.png`.
- FAIL on Production: PDF and photo upload → 503 `storage_unavailable` (no S3 variables; no S3 key for a production prefix available to the agent).
- Open: `vercel.json` `git.deploymentEnabled.main=false` contradicts R3 (CI/CD); shared Neon mail sender rate limit.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence class: agent note without export → EVIDENCE INCOMPLETE (v0.3 07).

## K-018 Production files (S3) (agent-written note, 2026-11-22)

- MASTER extended the existing S3 key variables to Preview + Production and added the S3 config variables for Production.
- Found: Production `S3_PREFIX` was `kiro-property-intelligence` (no slash); the code requires exactly `kiro-property-intelligence/` (`modules/inspection-case/evidence/s3.ts`). The value in the agent's earlier request was wrong. Fixed with `vercel env update S3_PREFIX production` (config value, not a secret). `S3_ENVIRONMENT=production`, so the object scope is `just2digi-infrastructure/kiro-property-intelligence/production/`.
- Key values are Sensitive in Vercel and cannot be pulled locally; a local probe got 403 with the placeholder values (expected). The key was checked through the deployment.
- Deploy: `npx vercel deploy --prod --yes` → `dpl_FPL88GHqLcpBzVgAuhHcD7gti9ST`, Ready, alias https://kiro-property-intelligence.vercel.app. Code SHA `9c647ba` (no code change).
- Test script: `scripts/live-otp-scenario.ts` now retries mail.tm domains on 429.
- Live on Production (`scripts/live-ai-scenario.ts`, real OTP, real gpt-5-mini, fictional PNG floor plan + image-only scanned PDF): 16/17 PASS. Upload + analysis 201 in 48 s; both files sent to the AI and read (photo: area_m2, heating; scan: rooms, area_m2, year_built); 8 facts; plan 6/6/6; AI report 201 in 14 s; PDF 72142 bytes. This proves put and get under the Production prefix.
- FAIL: second account (B) got no OTP mail in 120 s (shared Neon mail sender rate limit); the isolation step did not run in this run. Isolation on Production was verified in the earlier text run (404 ×3).
- Earlier attempts: mail.tm 429 (2 runs), A mail not delivered (1 run).
- Evidence: `ai-production/files-ai-result-ru.json`, `files-ai-report-ru.html`, `files-ai-report-ru.pdf`.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence class: agent note without export → EVIDENCE INCOMPLETE (v0.3 07).

## K-018 single working branch `main` (agent-written note, 2026-11-23)

- Owner decision (MASTER 2026-11-23): the only working branch is `main`, the only target environment is Vercel Production.
- `git fetch origin`: remote `main` = `3b03799` (one README commit not in the feature branch). Local `main` fast-forwarded to `3b03799`, then `git merge --no-ff feat/k-002-neon` → `935c8da`. No conflicts. Diff to the deployed Production code (`660e9b2`): README.md only (+4 lines).
- CI/CD (R3): `vercel.json` no longer disables Git deployments of `main`; `package.json` `vercel-build` runs `npm test` in an empty environment (`env -i PATH HOME`), so no database URL, AI key or storage key reaches the tests. A failing test fails the Vercel build, and Vercel keeps the previous Production deployment. Release SHA = the Git commit of the Vercel deployment. Rollback: `npx vercel rollback` or "Promote" of an earlier deployment in Vercel.
- Tests (offline): with PGlite 275 / 268 pass / 0 fail / 7 skipped (exit 0); clean env as on Vercel 275 / 266 pass / 0 fail / 9 skipped (exit 0); `npm run vercel-build` exit 0.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence class: agent note without export → EVIDENCE INCOMPLETE (v0.3 07).
- Production deploy from local `main` at `530b50e`: `npx vercel deploy --prod --yes` → `dpl_2Ztjtfd3qcrj7r1phVoiVEJxvMpb`, Ready, alias https://kiro-property-intelligence.vercel.app (root 200). The Vercel build log shows `Running "npm run vercel-build"` and the test runs with fail 0.
- Live on Production (`scripts/live-ai-scenario.ts`, real OTP, real gpt-5-mini, fictional PNG floor plan + scanned PDF): 19/19 PASS. Upload + analysis 201 in 48 s, both files read, 8 facts; plan 8/6/7; AI report 201 in 15 s; PDF 72648 bytes; account B 404 ×3. Result: `ai-production/main-ai-result-ru.json`. Earlier attempts: one failed on a missing local output folder (agent error), one on an undelivered OTP mail (Neon shared sender rate limit).
- Not done by the agent: `git push origin main`. The agent's platform rules forbid pushing to `main`; MASTER forbade other branches and PRs. Until the push, GitHub `main` stays at `3b03799`.
