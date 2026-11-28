# Competition release: Your Little Engineer, Kiroween 2026

Status: K-043, 2026-11-28. Prepared for the owner's freeze decision. **The Git tag is NOT created yet.**

## 1. Identity of the release

| Item | Value |
|---|---|
| Product | Your Little Engineer (repository `kiro-property-intelligence`, `package.json` version `0.1.0`) |
| Category | Kiroween 2026, Frankenstein |
| Code in Production | commit `b15fba6f7fdff4045a57ff55bc6dee8aea65e06c` (K-042, 2026-11-27 20:33 +01:00), `origin/main` = local `main` before K-043 |
| Documentation commit | the K-043 commit on `main` (SHA in the K-043 section of `.kiro/evidence/build-log.md` and in the owner report). Documentation and one licence-table line only; no code change |
| Proposed tag | `kiroween-2026-final` on the K-043 commit, after the owner confirms (commands in §6) |
| Production deployment | `dpl_DLcMNbPqDy5TXn4J7BYjJHWyJQnD` (`kiro-property-intelligence-oy4azy8u9-oikua66.vercel.app`), target production, Ready, created 2026-11-27 20:37:28 +01:00 (`npx vercel inspect https://property.just2digi.app`, 2026-11-28) |
| Deployment → commit | the Vercel CLI does not show the Git SHA; the deployment was created 4 minutes after `b15fba6` and has the `…-git-main-…` alias. Owner: confirm the SHA on the deployment page in the Vercel dashboard |
| Public address | https://property.just2digi.app (HTTPS checked: 200, certificate valid, 2026-11-28). Old alias https://kiro-property-intelligence.vercel.app points to the same deployment |
| Kiro Runtime | `https://kiro-runtime.just2digi.app`, Docker on the existing VPS via Coolify, built from `services/kiro-runtime/Dockerfile` of `main` |

If the owner pushes the K-043 commit, Vercel's Git integration may build a new Production deployment with the same code
and new documents. That is an automatic CI/CD deployment, not a manual one. If the owner wants the tagged deployment ID
to stay `dpl_DLcMNb…`, push the tag only or record the new deployment ID after the push.

## 2. Infrastructure

| Part | Service | Notes |
|---|---|---|
| Web and API | Vercel project `kiro-property-intelligence` (team `oikua66`) | `vercel.json`: `/` → `/api/inspect`, legacy sign-in paths redirect to `/`, `api/report.ts` and `api/materials.ts` maxDuration 300 s; build `vercel-build` = `npm test` |
| Database | Neon PostgreSQL (Production branch) | migrations: `infra/database/` (see `TECHNICAL_REFERENCE.md` §3) |
| Object storage | OVHcloud S3, private bucket | originals and photos; access only through the API |
| AI | OpenAI API (one provider) | model from `OPENAI_MODEL` / `AI_ANALYSIS_MODEL` |
| Specialist agents | Kiro Runtime (`kiro-cli`, personal Kiro sign-in, credits) | see `KIRO_USAGE.md` |
| Domain | `property.just2digi.app` | connected by the owner |

## 3. Main dependency versions

| Component | Version |
|---|---|
| Node (local build/test machine) | 24.21.0 (Vercel uses the project's Node setting) |
| Runtime image | `node:22-bookworm-slim` + `kiro-cli` latest at image build (3.7.0 locally on 2026-11-28) |
| TypeScript | 5.9.3 |
| `@aws-sdk/client-s3` | 3.1171.0 |
| `pdfkit` | 0.20.2 (with `dejavu-fonts-ttf` 2.37.3) |
| `pg` | 8.23.1 |
| `qrcode-generator` | 1.4.4 |
| `@vercel/blob` | 2.9.0 |
| `@neon/config` / `@neon/env` | ^1.11.3 / ^1.6.15 |
| `@supabase/supabase-js` | ^2.57.4 (legacy M3 code path, not used by the product flow) |
| Tests | `tsx` ^4.20.6, `jsdom` 31.0.0, `pg-mem` 3.0.14 |
| Vercel CLI used for deployments | 68.0.0 |

## 4. Demo mode
- `modules/demo`, switch `DEMO_MODE_ENABLED` (default on; `false` turns it off: no demo buttons, `403 demo_off`).
- State in Production on 2026-11-28: **on**. One full demo run was made that day for the video (case of the fictional
  demo house; real AI and the three Kiro agents).
- The demo house and all demo data are fictional; photos are licensed (`fixtures/intake/demo-*/LICENSES.md`).
- Removal later: `TECHNICAL_REFERENCE.md` §9.5.

## 5. How to reproduce the competition scenario
1. Open https://property.just2digi.app (English on the first visit; a 5 s intro, «Skip» closes it).
2. «Try a ready example» → the card of the fictional demo house (photos, price, area, documents).
3. «Analyse» → the engineer's talk; choose «Use the demo data» (one time).
4. «Let's go and see» → Preparation: «Write the preliminary report» / «Open the preliminary report».
5. «Inspect with me» (on a phone: open the link/QR) → checklist filled with demo data, seller questions with answers,
   «Free inspection» with photo review.
6. «Specialists ›» → three cards with numbers and diagrams: dew point ≈ 12.5 °C, ceiling heat loss ≈ 1005 W,
   phase L2 ≈ 30.7 A against a 25 A breaker.
7. «Final report ›» → «Open the final report» (HTML) and «Download PDF».
8. Footer: Terms of Service, Privacy Policy (drafts), Business Model & Roadmap, Contact.
Each new demo start costs real AI calls and Kiro credits. «Continue» on the home page resumes the started case without a
new analysis.

## 6. Freeze procedure (owner)
1. Read `docs/README.md`, `HANDOVER.md`, `REPO_PUBLIC_READINESS.md`; decide the items in `HANDOVER.md` §8.
2. Push `main` (owner): `git -c http.postBuffer=157286400 -c http.version=HTTP/1.1 push origin main`.
3. Confirm the Production deployment and its SHA in the Vercel dashboard; record it in the build log.
4. Create and push the tag (owner, after confirmation):
   ```
   git tag -a kiroween-2026-final -m "Kiroween 2026 final competition version" <K-043 commit SHA>
   git push origin kiroween-2026-final
   ```
5. From then on no commercial changes in this repository (owner order K-043 §6). Fixes needed for judging only by an
   explicit owner order.
6. Keep Vercel, Neon, OVH, the VPS Runtime and the domain running and paid until the results are announced.

## 7. Competition materials
Listed with their storage paths in `MATERIALS_ARCHIVE.md`.

## 8. Final identifiers (K-046, 2026-11-28)
| Item | Value |
|---|---|
| Final competition commit | the K-046 commit on `main` (it contains this section; SHA given to the OWNER in the K-046 report and logged in the build log after the push) |
| Annotated tag | `kiroween-2026-final` on that commit, created by the OWNER after the deployment check (§9) |
| Final Production deployment | the deployment Vercel builds from that commit after the push; record its `dpl_…` ID here and in the build log |
| Licence | MIT (approved by the OWNER, K-046) |
| URLs kept | `https://property.just2digi.app`, `https://kiro-property-intelligence.vercel.app`, `https://github.com/oikua66/kiro-property-intelligence` |

## 9. Retired legacy routes and old credentials
- Since K-045 `/api/p0` and `/api/search` answer 410 and read no env var. The obsolete Production variables
  `DIM_RIA_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` are removed by the OWNER before the final deployment.
- Older deployments keep the env values they were built with. Checked 2026-11-28: their unique URLs
  (`kiro-property-intelligence-<hash>-oikua66.vercel.app`) redirect to Vercel sign-in (302, Deployment Protection), so
  they are not open to the public. They stay reachable for anyone holding a protection bypass secret, and an
  *Instant Rollback* to one of them would expose the old routes again on the public domains.
- Recommended (OWNER): revoke or rotate the DIM.RIA API key and the legacy Supabase service-role key at their providers
  (or pause the unused Supabase project); rotate the Vercel "Protection Bypass for Automation" secret if one exists; do
  not roll back past the final deployment.
