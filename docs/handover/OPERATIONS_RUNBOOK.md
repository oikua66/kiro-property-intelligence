# Operations runbook

Status: K-044, 2026-11-28. The steps a new team needs that the other documents do not already give. It refers to
`TECHNICAL_REFERENCE.md` (TR) and `COMMERCIAL_RUNTIME_MIGRATION.md` (CRM) instead of repeating them.
Nothing here was executed in K-044: no deployment, migration, DNS or Production change.

## 1. Deploy from zero (new, empty environment)

| # | Step | Command / where | Check |
|---|---|---|---|
| 1 | Clone, install | `git clone …; npm ci` (Node 24 used locally) | `npm test` EXIT 0 offline |
| 2 | Neon project | create project; Production branch; (optional) development branch | connection string `postgresql://…?sslmode=require` |
| 3 | **Allow the new database in code** | `modules/storage/endpoint-guard.ts` lists the allowed Neon endpoint and branch IDs **hard-coded**; `NEON_ALLOWED_ENDPOINT` can only narrow the list. A new database needs a code change here (fork task) | `npm test` (endpoint guard tests) |
| 4 | Schema | apply `infra/database/neon/*.sql` in file-name order (11 files, idempotent). `scripts/neon-apply-one.ts <file> --confirm-production` with `DATABASE_URL` of the new database, or `psql -f` per file. Do **not** use `infra/database/migrations/` (Supabase era) | `scripts/neon-schema-report.ts`; `scripts/neon-rls-check.ts` if `DB_RLS` will be on |
| 5 | Object storage | private S3-compatible bucket; key with access to this bucket only; no public ACL | upload/read through `/api/evidence` in step 9 |
| 6 | **Storage path** | the object path constant `STORAGE_PATH` in `modules/inspection-case/evidence/s3.ts` contains the word `development` (historical, used by Production); set `S3_PREFIX`/`S3_ENVIRONMENT` for the new bucket and decide whether the fork renames the constant | TR §4.3 |
| 7 | AI key | `OPENAI_API_KEY`, `OPENAI_MODEL` (TR §5.1) | `POST /api/materials?action=analyze` answers with a card |
| 8 | Vercel project | import the repo; build command from `package.json` (`vercel-build` = `npm test` in an empty env); set env vars of TR §11.5 (Production scope); `CASE_API_TOKEN` = new random ≥ 32 chars; `APP_BASE_URL` = the new public origin | first deployment Ready |
| 9 | Smoke check | open the site; own material: paste a text, confirm, «Analyse»; upload one photo; open final report HTML and PDF | each step answers; no 5xx in Vercel logs |
| 10 | Specialists (optional) | Runtime per `services/kiro-runtime/README.md` (competition) or the replacement runner (CRM §5); set `KIRO_RUNTIME_URL`, `KIRO_RUNTIME_SECRET` | `/health`, `/ready`, `node scripts/runtime-smoke.mjs <url>` |
| 11 | Domain | add the domain to the Vercel project, then DNS | HTTPS 200 |

Values are never copied from another project. Secrets live only in Vercel / the Runtime host.

## 2. Configuration of the infrastructure (summary)
| Area | Where it is configured | Reference |
|---|---|---|
| Functions, rewrites, redirects, timeouts | `vercel.json` | TR §11.1 |
| Env vars (names, purpose, required) | Vercel project settings | TR §11.5 |
| Database access policy | `modules/storage/endpoint-guard.ts`, `DB_RLS` | TR §3.6 |
| Storage | `EVIDENCE_STORAGE=ovh-s3`, `S3_*` | TR §4.3, §11.3 |
| Guest limits | `GUEST_*` env vars | TR §2.1 |
| Sign-in (off in the competition) | `AUTH_ENABLED`, `NEON_AUTH_BASE_URL`, `ACCOUNTS_UI`, `DB_RLS` | TR §2.7 |
| Demo | `DEMO_MODE_ENABLED` | TR §9 |
| Translation | `TRANSLATION_ENABLED`, `TRANSLATION_PROVIDER`, `TRANSLATION_DAILY_CHAR_LIMIT` | TR §6.4 |
| Runtime | Coolify app, volume `/data`, `KIRO_RUNTIME_SECRET`, `MAX_PARALLEL`, `MAX_QUEUE`, `AGENT_TIMEOUT_MS` | `services/kiro-runtime/README.md` |

## 3. Replacing the AI provider
Current state (code at `b15fba6`): only OpenAI is implemented. `AI_ANALYSIS_PROVIDER` accepts only `openai`; the API
base URL `https://api.openai.com/v1` is a constructor default in `modules/property-intake/openai.ts` and
`modules/inspection-case/translation/providers.ts` and is **not** read from an env var.

| Change | Needs code? | How |
|---|---|---|
| Another OpenAI model | no | `OPENAI_MODEL` / `OPENAI_TRANSLATION_MODEL` (fallback chain and retirement rules: TR §5.1) |
| OpenAI-compatible endpoint (e.g. a gateway with the same Chat Completions API) | small | pass `baseUrl` from a new env var in `createAnalysisProvider` and the translation factory; keep JSON mode |
| Another provider (Anthropic, Gemini, Mistral, Bedrock …) | yes | model-access interface and adapter (CRM §2, stage 2); keep `validateAIOutput` and `ensureLanguage` unchanged |
| Specialists without Kiro | yes | CRM §1 K1–K8 and stages 3–5; MCP tools and `calc.mjs` unchanged |
Each change is accepted with the demo-house regression set (CRM §6) and `npm test`.

## 4. Recovery
| Failure | Action | Notes |
|---|---|---|
| Bad deployment | Vercel dashboard → Deployments → previous Ready deployment → *Instant Rollback* / *Promote to Production* | code-only; database is not rolled back |
| Build blocked | a failing test blocks the deploy by design (`vercel-build` = `npm test`); fix and push | |
| Database damage | Neon branch restore / point-in-time restore inside the plan's history window (Free: 6 h, paid plans longer; `THIRD_PARTY_LICENCES.md` B.3) | not tested in this project; test it in the fork before go-live |
| Lost objects | depends on the bucket: enable versioning or a backup copy in the fork (not configured in the competition setup as far as the repo shows) | owner checks OVH bucket settings |
| Runtime down | Coolify → redeploy; if `/ready` is 503: `kiro-cli login` again in the container terminal (sign-in is in `/data`); jobs in memory are lost, the app repeats a specialist run within its limits | app keeps working without specialists |
| Secret leak | rotate in the provider console, update Vercel / Runtime env, redeploy; `CASE_API_TOKEN` rotation invalidates open handoff codes and changes client keys (TR §13.4) | |
| Domain/DNS | Vercel → Domains; `just2digi.app` uses Vercel DNS, renewal 2027-11-05 | owner only |

## 5. Running the tests
| Command | What | Needs |
|---|---|---|
| `npm test` | typecheck, docs/UML drift, all offline suites (332 tests at K-043: 314 pass, 18 skipped) | nothing (no network, no secrets) |
| `env -i PATH="$PATH" HOME="$HOME" npm test` | the same with an empty environment, as on Vercel | – |
| `npm run docs:uml` | UML vs code check only | – |
| `node scripts/check-translations.mjs` | every UI key in ru/sr/en/he (not part of `npm test`) | – |
| `npm run test:live` | live suites against a Neon **test** branch | `.env.k002`, `K002_CONFIRM_TEST_BRANCH=yes` |
| `scripts/live-*.ts`, `scripts/live-specialists.mjs`, `scripts/runtime-smoke.mjs` | live checks against a published app / Runtime | real services; they spend AI and Kiro credits |
Skipped tests: DB-backed tests need PGlite, which is not a dependency (TR §12.2).

## 6. Switching off competition components
| Component | Switch (no code) | Removal (code task) |
|---|---|---|
| Demo house and demo data | `DEMO_MODE_ENABLED=false`, redeploy | TR §9.5 checklist (11 coupling points) |
| Older demo cases (K-012b) | off unless `DEMO_CASES_ENABLED=true` | `modules/inspection-case/demo.ts` (keep `clientKey`, `clientAddress`, `sameOrigin`) |
| Kiro specialists | remove `KIRO_RUNTIME_URL` / `KIRO_RUNTIME_SECRET` → no specialists shown | CRM |
| Legacy P0 endpoints `api/p0.ts`, `api/search.ts` | remove `DIM_RIA_API_KEY` (and Supabase vars) → they answer 503 | delete the files and `modules/search` legacy paths, update UML |
| Legacy M5 page `api/inspection.ts` | not linked | delete + UML |
| Competition texts | – | `docs/content/YLE-K040-public-content.md` `competition` lines, regenerate content data |
| Kiro development files | not loaded at runtime | keep as history or move to `docs/history/` |

## 7. Developing without Kiro Crew
- Everything runs with Node and npm; no Kiro tool is needed to build, test or deploy.
- `.kiro/steering/*.md` are plain rules: copy them into the new team's contributor guide (e.g. `CONTRIBUTING.md` or an
  `AGENTS.md` read by other coding assistants).
- `.kiro/specs/` format (requirements → design → tasks) can continue as plain markdown in `docs/specs/`.
- The IDE hooks map to ordinary checks: add `node scripts/check-translations.mjs` to `npm test` or CI.
- Evidence: keep `build-log.md` style entries (task, base SHA, commit SHA, test result) in the new repo.
