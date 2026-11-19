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
