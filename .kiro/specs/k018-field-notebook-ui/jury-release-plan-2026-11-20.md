# K-018 — jury (judging) release on Production: preparation and operations for owner approval

Status: **PREPARED, NOT EXECUTED.** Agent-written (Kiro Crew coordinator), 2026-11-20. No Production migration, Production secret or Production deployment was made.

## 1. Document conformity gate

| Requirement (MASTER 2026-11-20) | Document / section | Status |
|---|---|---|
| Production = jury version with fictional data, not commercial use | v0.3 03 «Два deployment»: Judging = fixed SHA, own Vercel deployment/URL, own Neon data, S3 prefix + IAM, test accounts, AI budget, stable to 29.01.2027; 09 O8 | OK |
| No real client documents until the privacy gate | 06 §9 (no real client documents in the public contest without the controls), 06 §10 (controller O6, legal bases, retention open) | OK — enforced by `MATERIALS_MODE=fictional_only` (server + page) |
| Sign-in by code, no technical tokens | 01 §3, README «Неизменные принципы» | OK — Neon Auth email OTP |
| No real payments | README, 01 §8 C-06 | OK — no payment code exists |
| No unconfirmed claims of full AI analysis | safety steering, 03 «Что не следует считать сделанным» | OK — AI is off without `OPENAI_API_KEY`; the page says «Analysed by rules (not AI)» |
| A normal push must not update the jury app | 03 «Два deployment», 02 «Независимый deployment судей» | **Was not met**: Vercel Git integration had Production Branch `main`. Fixed in repo: `vercel.json` `git.deploymentEnabled.main = false` (takes effect with the next deployment that carries it) |
| Production migrations, secrets, deploy need explicit owner permission | README §5, 09 E08, MASTER order §3 | requested in §3 below |
| Do not mix development and Production; do not copy the test database | MASTER order; 03 | plan uses a separate branch, schema only |

## 2. Facts checked (read only, 2026-11-20)

- `https://kiro-property-intelligence.vercel.app` answers **404** (no current production deployment of this app).
- Vercel Production env: only legacy `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `DIM_RIA_API_KEY`. No `DATABASE_URL`, `CASE_API_TOKEN`, S3, auth variables.
- Vercel project: Git `oikua66/kiro-property-intelligence`, Production Branch `main`, function region `iad1` (USA), Node 26.x.
- Code guard: only the development endpoint `ep-wispy-shadow-baejj19w` is allowed; the old production endpoint `ep-damp-thunder-bafjcqqo` is always refused (`modules/storage/endpoint-guard.ts`). A jury database needs its endpoint added to the guard in code (one reviewed commit).
- Neon Auth production checklist (neon.com/docs/auth/production-checklist, 2026-11-09): trusted domains; own SMTP recommended (the shared sender `auth@mail.myneon.app` is rate-limited); application name; disable "Allow Localhost".
- Live on development (2026-11-20): the auth branch refuses a POST without Origin (`MISSING_OR_NULL_ORIGIN`) and from an untrusted origin (`INVALID_ORIGIN`). So every app address must be a trusted domain of its auth branch.

## 3. Operations that need the owner's permission (in order)

| # | Where | Operation | Who |
|---|---|---|---|
| P1 | Neon Console | Create branch `judging` in project `kiro-property-intelligence` from `development`, **schema only** (no test data). Give the agent its endpoint id and branch id (not the password). | owner |
| P2 | code (agent) | Add the `judging` endpoint/branch to the endpoint guard (`APPROVED_ENDPOINTS`), keep `ep-damp-thunder-bafjcqqo` denied; tests; local commit | agent, after P1 |
| P3 | Neon `judging` | Check that the schema has all migrations (`scripts/neon-schema-report.ts`); apply only missing ones with `scripts/neon-apply-one.ts` (guarded, one transaction each). No data copied. | agent, needs permission |
| P4 | Neon Console, `judging` | Enable Neon Auth: Email OTP on, magic link off; trusted domain `https://kiro-property-intelligence.vercel.app`; application name «Your Little Engineer»; Allow Localhost **off**; sender: shared for a small jury, or own SMTP (owner decision, credentials stay in Neon). Give the agent the Auth base URL. | owner |
| P5 | OVH S3 | Separate prefix `kiro-property-intelligence/judging/` and an IAM key limited to it (03). | owner |
| P6 | Vercel Production env (secrets via `vercel env add … production`, never printed) | `DATABASE_URL` (judging, pooled), `CASE_API_TOKEN` (new random), `AUTH_ENABLED=true`, `APP_BASE_URL=https://kiro-property-intelligence.vercel.app`, `NEON_AUTH_BASE_URL` (P4), `DB_RLS=on`, `MATERIALS_MODE=fictional_only`, `EVIDENCE_STORAGE` + `S3_*` (P5). AI stays off unless the owner sets an AI key and daily budget (O4). Remove nothing else without a decision. | agent, needs permission; S3 key from owner |
| P7 | Vercel | `vercel deploy --prod` of one fixed, recorded SHA (after the Preview acceptance). Production deploy is then manual only (`vercel.json`). | agent, needs permission |
| P8 | Production URL | Same published scenario as on Preview: OTP with a test inbox, two accounts, portfolios, own fictional materials, inspection, HTML/PDF, RLS check, RU/SR/EN/HE. Evidence in `RUN.md`. | agent |

Optional, owner decision: function region `fra1` (EU, next to Neon `eu-central-1` and OVH) instead of `iad1`.

## 4. What is ready in code for the jury release

- Neon Auth email OTP adapter checked against the live development auth branch: endpoint names, cookie `__Secure-neon-auth.session_token`, user and session shape, `INVALID_OTP`; untrusted origin → 503 `auth_unavailable`.
- RLS in the API (`DB_RLS=on`), checked on development (unknown account sees 0 rows).
- Fictional-only mode (`MATERIALS_MODE=fictional_only`): server answers 400 `fictional_confirmation_required` without the confirmation; samples allowed; notice + checkbox in RU/SR/EN/HE.
- Production deploy only manual (`vercel.json`).

## Later change — v0.3 rev2 (owner decision R1, R3, 2026-11-21); the text above is kept as history
**This plan is CANCELLED.** There is no separate judging version, branch `judging`, S3 prefix `judging/` or judging AI configuration (P1–P7 are void). The jury uses Production like any user. Production is reached through CI/CD (automatic deployment after passing checks, blocked on failure, release SHA, rollback). Still valid from this plan: separate Production database and secrets, Neon Auth on the Production branch with the Production domain trusted and «Allow Localhost» off, own SMTP recommended, endpoint guard extended for the Production endpoint. `vercel.json` `git.deploymentEnabled.main = false` contradicts R3 and is to be replaced by the CI/CD setup in the task that builds it.
