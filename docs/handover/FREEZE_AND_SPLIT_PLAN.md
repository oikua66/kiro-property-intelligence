# Competition freeze and commercial split: owner decisions and plans

Status: K-044, 2026-11-28. Prepared for the owner. **No decision is taken here.** Nothing was published, tagged,
created, migrated or changed in Production, DNS or domains.

## 0. Facts checked on 2026-11-28 (read-only)
| Item | State |
|---|---|
| GitHub `oikua66/kiro-property-intelligence` | **PRIVATE**, no licence detected, About: description empty, homepage `https://kiro-property-intelligence.vercel.app` (`gh repo view`) |
| `origin/main` | `b15fba6` (K-042). K-043 `3ec56c3` and K-044 are **local only** (not pushed) |
| Tags on GitHub | none |
| `.kiro/` at the repository root | yes: agents, prompts, hooks, skills, specs, steering, evidence |
| Production deployment | `dpl_DLcMNbPqDy5TXn4J7BYjJHWyJQnD`, Ready, aliases `property.just2digi.app`, `kiro-property-intelligence.vercel.app`, `…-git-main-…` |
| Domain `just2digi.app` | Vercel DNS, renewal 2027-11-05 (`vercel domains ls`) |
| Production env var **names** (`vercel env ls production`, no values read) | `APP_BASE_URL AUTH_ENABLED CASE_API_TOKEN DATABASE_URL DB_RLS DIM_RIA_API_KEY EVIDENCE_STORAGE KIRO_RUNTIME_SECRET KIRO_RUNTIME_URL MATERIALS_MODE NEON_AUTH_BASE_URL OPENAI_API_KEY OPENAI_MODEL S3_* (9) SUPABASE_SERVICE_ROLE_KEY SUPABASE_URL` |
| Secrets in Git history | none real (`REPO_PUBLIC_READINESS.md`) |

`DIM_RIA_API_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` **are set in Production**, so the legacy public
endpoints `/api/p0` and `/api/search` are probably active (TR §13.2 item 5: no auth, no rate limit; `/api/p0` writes
with the Supabase service-role key). This was not called, to avoid paid requests. See decision 9.

## 1. Nine owner decisions

| # | Question | Current state | Consequences | Recommendation | Version | Blocks freeze? |
|---|---|---|---|---|---|---|
| 1 | **Licence** of the competition repository | none; README says "owner chooses" | Kiroween requires an open-source licence and a public repo; without it the submission does not pass | **MIT** (simplest, permissive, all dependencies compatible) or Apache-2.0 (adds a patent grant). The commercial repo gets its own proprietary licence | competition | **yes** |
| 2 | **Make the repository public** and fill GitHub About | private; About empty; homepage = old Vercel URL | judges cannot open the code | after 1, 3, 4, 5: set Public; About: description "Your Little Engineer — property buyer's engineering assistant (Kiroween 2026)", homepage `https://property.just2digi.app`, topics `kiro`, `kiroween`; licence shows automatically from `LICENSE` | competition | **yes** |
| 3 | **Personal Gmail** in 290 commit records | in history | visible to everyone once public | keep it (history is the development record; it is the owner's own address) **or** hide it by GitHub e-mail privacy for future commits only. Do not rewrite history (it changes all SHAs, breaks the build-log references) | competition | only if the owner refuses to publish it |
| 4 | **Evidence screenshots** (~130 images in `.kiro/evidence/runs/`) | text checked; sample shows only disposable test mailboxes | an image could show a real address or code | owner skims K-018/K-020 folders once; if something is found, remove it in a normal commit (history keeps it: then decide on 3-style action) | competition | yes, until checked |
| 5 | **`docs/design/`** (Claude design package, 11 MB, 6 original character SVGs) | untracked, not in `.gitignore` | not in the public repo; the SVGs are "original material" judges may expect | commit only `docs/design/claude-v0.1/design/character/*.svg` (36 KB) and add `docs/design/` rest to `.gitignore`; keep the full package private | competition | no |
| 6 | **Kiro Runtime in Production** vs v0.3 03 ("Kiro only in development") and `specialist-calls.md` rule 5 | Runtime used since K-023; approval not recorded in `APPROVAL.md` | documents contradict the product; Kiro terms for public serving are not confirmed (`THIRD_PARTY_LICENCES.md` B.1) | record an owner decision (new R-item) that the Runtime is approved for the competition only; ask Kiro (Discord/office hours) in writing about the personal sign-in | competition (decision) / commercial (replace) | no (record before submission) |
| 7 | **Tag `kiroween-2026-final`** | not created | no fixed reference for judges and for the fork | create on the last competition commit after 1–5 are done (plan §2) | competition | it *is* the freeze |
| 8 | **Commercial repository** | not created | none until ordered | create private `your-little-engineer` from the tag (plan §3) | commercial | no |
| 9 | **Small fixes and legacy exposure** | `.gitignore` lacks `!.env.example`; `.env.example` incomplete and contains old identifiers; local font path in `fixtures/intake/demo-house/make-docs.mjs`; photo h5 CC BY-SA; no visible photo credits / `THIRD-PARTY-NOTICES`; legacy `DIM_RIA_API_KEY` + Supabase vars active in Production | public misuse of `/api/p0` and `/api/search` (cost, writes); licence attribution gaps | one owner-approved small task before the tag: (a) remove `DIM_RIA_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` from Production env (endpoints then answer 503; product flow does not use them); (b) add `LICENSE`, `THIRD-PARTY-NOTICES`, credits line; (c) `.gitignore`/`.env.example`/font path. Replace h5 in the commercial version | both | (a) and (b) recommended before the tag |

## 2. Competition freeze plan (`kiroween-2026-final`)

| Step | Who | Action | Check |
|---|---|---|---|
| 1 | Owner | decisions 1–6, 9 | written answer |
| 2 | Crew (separate task) | commit `LICENSE` (+ notices, credits line, `.gitignore`, `.env.example`, character SVGs per decision 5); docs only, no functional change | `npm test` EXIT 0 |
| 3 | Owner | push `main` (`git -c http.postBuffer=157286400 -c http.version=HTTP/1.1 push origin main`) | `origin/main` = local |
| 4 | Vercel (automatic) | Git integration may build a Production deployment from the pushed commit (same code + docs). The URL stays the same | deployment Ready; `property.just2digi.app` 200; demo «Continue» works |
| 5 | Owner | env decision 9a in Vercel (if approved) + redeploy | `/api/search` → 503 |
| 6 | Owner | GitHub: Public; About description and homepage `https://property.just2digi.app` | `gh repo view` → PUBLIC, licence MIT/Apache |
| 7 | Owner | `git tag -a kiroween-2026-final -m "Kiroween 2026 final competition version" <commit>`; `git push origin kiroween-2026-final` | tag on GitHub |
| 8 | Owner | Devpost: repository URL `https://github.com/oikua66/kiro-property-intelligence`, app URL `https://property.just2digi.app`, video, Kiro usage text (`KIRO_USAGE.md`) | submission matches tag |
| 9 | Owner | record the Production deployment ID of the tag in `COMPETITION_RELEASE.md` / build log | |
| 10 | Everyone | after the tag: no commercial work in this repository; keep Vercel, Neon, OVH, VPS Runtime, Kiro sign-in and domain running until results | |

Checks covered: public repo (6), licence and About (2, 6), `.kiro` at root (already true), sources/resources/instructions
complete (README, HANDOVER, RUNBOOK; character SVGs per 5), no secrets (audit; 9a removes legacy exposure), published
version = submission (8, 9), URLs unchanged (no rename of repo, project or domain).

## 3. Commercial split plan (private `your-little-engineer`)
Detailed steps: `COMMERCIAL_FORK_PLAN.md` (name updated to `your-little-engineer`). Summary:

| Need | How |
|---|---|
| Source, history, architecture, methodology, docs | clone from the tag `kiroween-2026-final` with full history into a new private repo; `docs/` and `.kiro/` come along |
| Separate Vercel project | new project on a **Pro** team (Hobby is non-commercial) |
| Separate database | new Neon project, schema from `infra/database/neon/*.sql`; **code change** in `modules/storage/endpoint-guard.ts` (hard-coded endpoint IDs) |
| Isolated materials | new private bucket and key; decide `STORAGE_PATH` naming (`OPERATIONS_RUNBOOK.md` §1 step 6) |
| Separate env vars | all new values; never `vercel env pull` from the competition project |
| Independent deploy | fork's own Git integration; competition project untouched |
| Kiro Runtime / Custom Agents → commercial AI | `COMMERCIAL_RUNTIME_MIGRATION.md` (same HTTP contract, new runner, prompts unchanged) |
| MCP calculators and deterministic formulas | kept unchanged (`mcp/engineering-calc`), regression set CRM §6 |
| Turn off the demo | `DEMO_MODE_ENABLED=false`; later removal TR §9.5 |
| No dependency on Kiro Crew | `OPERATIONS_RUNBOOK.md` §7 |
| No user data | nothing is exported from the competition database or bucket |

## 4. Owner actions (in order)
1. Answer decisions 1–6 and 9.
2. Approve the small pre-tag task (licence, notices, `.gitignore`, `.env.example`, SVGs).
3. Remove the legacy env vars from Production (if 9a approved).
4. Push `main`, make the repo public, fill About, create and push the tag.
5. Submit on Devpost; keep services running until results.
6. Later, by a separate order: create `your-little-engineer`, new Vercel Pro, Neon, bucket, keys, runtime host.

## 5. Risks to existing links and infrastructure
| Risk | Effect | Avoid |
|---|---|---|
| Renaming the GitHub repo or the Vercel project | GitHub redirects the repo, but the Vercel alias `kiro-property-intelligence.vercel.app` and Coolify's Git source may break | do not rename; the commercial repo is a new repo |
| Push of K-043/K-044 triggers a new Production deployment | new deployment ID; same code | record the new ID; rollback is one click |
| Removing legacy env vars | `/api/p0`, `/api/search` answer 503 | product flow does not use them (TR §13.2) |
| `APP_BASE_URL` (value not read) | used only by sign-in (`modules/account/config.ts`), which is off; no effect on the competition flow | if sign-in is ever turned on, it must be the public origin (owner) |
| Personal Kiro sign-in or credits expire during judging | specialists stop; the rest works | keep credits; check `/ready` daily |
| Free tiers (Neon Free history 6 h, Vercel Hobby) | limited recovery; Hobby not for commercial use | competition only; commercial on paid plans |
| Domain `just2digi.app` renewal 2027-11-05 | site unreachable if it lapses | auto-renew on |
| Sharing services between competition and commercial | commercial changes reach the judges' version | nothing shared (plan §3) |
| History rewrite (decision 3) | all SHAs change; build-log and tag references break; forks diverge | not recommended |
| Making the repo public before decision 4 | an image with private data becomes public | skim images first |
