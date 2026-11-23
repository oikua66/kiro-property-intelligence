# K-020 Stage A — open access: run note

Agent-written (Kiro Crew coordinator session, 2026-11-23). Evidence class: agent note without session export → EVIDENCE INCOMPLETE (v0.3 07).
No sub-agents, no hooks.

## Work
- Base SHA `8088b62` (`main`). Commits `dd6f637` (stage A) and `7eaad3e` (landing button style, live script), on `main`, local until MASTER pushes.
- Spec: `.kiro/specs/k020-open-access/` (conformity gate, UML impact none, traceability table).
- Server: guest research = anonymous same-origin POST `/api/materials?action=analyze` (Origin required); case without portfolio
  with its own access token; limits before the AI call (`modules/materials/guest.ts`: 5 new guest cases per client per hour,
  60 in total, 120 AI calls per hour without an account, 6 analyses and 5 AI drafts per guest case; env can only lower; `GUEST_ACCESS=off`).
  Client key = HMAC of the address with the server secret (no raw IP stored). Own materials need the confirmation (06 §4a);
  a guest confirmation is case event `materials.confirmed` (terms version, date). No new table, endpoint or migration.
- UI: open welcome page first in every new visit (`sessionStorage`), greeting (A2), what/who/how/result, five working
  languages (SR Latin and Cyrillic separate), «Попробовать на готовом примере» (sample through the normal intake, real AI),
  «Проверить свой объект», optional «Войти в свой кабинет», «Продолжить» for a saved guest case. Header language buttons and
  the script switch removed. Sign-out returns to the welcome page. Original greet pose of the Claude package; no new character.
- Tests changed to the owner decision: start screens open after a started visit; language per visit instead of in-session switch;
  K-012b demo path replaced by the guest intake in the page test. New: `tests/modules/materials/landing.test.ts`, `guest.http.test.ts`.

## Tests
- `env -u K002_DATABASE_URL -u DATABASE_URL PGLITE_PATH=… npm test` (offline, pg-mem + PGlite, fake AI): 286 / 279 pass / 0 fail / 7 skipped, exit 0.
- Vercel build of each deploy runs `npm run vercel-build` (tests in an empty env).

## Production
- `npx vercel deploy --prod --yes` from local `main`: `dpl_CE5d2BUSM4yCfh8QbeMed9h2uaju` (`dd6f637`), then
  `dpl_DQMb9aaGfmjqSv7Y1RUNzKYKdCyM` (`7eaad3e`), Ready, alias https://kiro-property-intelligence.vercel.app.
- Live API (`OUT=.kiro/evidence/runs/K-020 tsx scripts/live-guest-scenario.ts https://kiro-property-intelligence.vercel.app`,
  against `dpl_CE5d…`, real OpenAI gpt-5-mini, Neon production, fictional materials): 17/17 PASS — page 200 without sign-in;
  guest demo 201 in 51 s, AI used gpt-5-mini, plan 8 risks / 7 directions / 7 questions; own text without confirmation 400,
  with it 201; no token 401; another guest's token 404 on case, materials, report and adding materials; AI report 201 in 18 s;
  PDF 70 KB; request from another site 401. Result: `guest-result.json`, `guest-report-ru.pdf`.
- Browser (local WebKit driver, Production): 390×844 and 1280×900 — landing RU/SR-Cyrillic/HE/EN, no e-mail field, no header
  switch, no sideways scroll (scrollWidth = width); HE `dir=rtl`; demo click → «Анализ выполнен AI (gpt-5-mini)»; reload in the
  same visit keeps the language and the case. Screenshots `screens/` (m- = 390 px, d- = desktop; RU demo result).
- Not checked live: the guest limits (429) — checked offline only, to save the AI budget.

## Open demo only — accounts hidden (owner decision 2026-11-23, agent-written)
- UI: `ACCOUNTS_UI` not `on` (Production) → no account call, no sign-in/registration/code/account buttons, browser requests
  without cookies (guest only); Neon Auth, `/api/account`, accounts and data unchanged. Logo + brand is a link home; «На главную»
  in the header and as the last tab; going home ends the visit (language can be chosen again) and keeps the guest case for
  «Продолжить начатый осмотр». Old addresses `/login /signin /sign-in /signup /sign-up /register /registration /account(s)
  /cabinet /portfolio /profile /otp /verify /auth[/…]` → 307 to `/`; `?view=`/`?action=`/hash cleaned by the page.
- Commits `52b0628`, then the last-tab change (see build-log). Tests 288 / 281 pass / 0 fail / 7 skipped (offline).
- Production `dpl_Hf2wvwB9YBZWv4nNn1vFrrkoEPYx` (`52b0628`): `curl` of 7 old addresses → 307 to `/`, `/` → 200.
- Browser (WebKit, Production, `dpl_Hf2w…`): 390 px — `/register` → welcome page, no sign-in element; demo with the real AI;
  inspection item marked «Замечание», «Сохранено»; questions; report with PDF button; «На главную» → welcome page with
  «Продолжить»; continue → 12 elements; logo → home; no sideways scroll. 1280 px — the same walk in the first run (item step
  used a wrong selector there); the rerun was refused by the guest limit: live `POST` → 429 `guest_limit` (limit working).
  The words «Без регистрации» on the welcome page are the only match of «регистрац» (a statement that none is needed).
