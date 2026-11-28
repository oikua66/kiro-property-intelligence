# Kiro Build Evidence Log

Use this file to record concrete Kiro usage for the hackathon submission.

## 2026-11-03

- Repository initialized.
- Steering rules added.
- Kiro Crew roles added: Coordinator, Scout, Normalizer, Verifier, Inspector.
- Frozen contracts added for Property Record v0.1 and M1→M2 envelopes.
- P0 end-to-end spec added.
- Hook plan added.
- Dedicated Supabase project created for M3: `zhldbflbddblkqkzcnkc` (`eu-central-1`).
- M3 Property Memory schema applied: `properties`, `property_sources`, `property_events`, `property_snapshots`, `property_conflicts`.
- RLS enabled on all M3 tables; no anon/authenticated policies added for the initial server-only MVP.
- Security advisor warning about mutable function search path fixed.
- Atomic `m3_create_property` and `m3_update_property` RPC functions added and restricted to `service_role`.
- Provider-neutral `PropertyMemoryRepository` interface and Supabase adapter added.
- M3 migrations mirrored into repository.
- M3 Kiro spec added: requirements, design, tasks, acceptance.
- Live smoke verification persisted a demo property and confirmed one snapshot plus one `property.created` event.
- M2 normalizer implemented as a source-neutral module with explicit provenance, missing-field reporting and warnings for unmapped raw data.
- M2→M3 bridge added: `IntakeNormalizationResult` is converted to PropertyRecord v0.1 and persisted only through `PropertyMemoryRepository`.
- Deterministic fixture `demo-futog-001` added for the P0 flow.
- M2 Kiro spec added: requirements, design, tasks, acceptance.
- Live M2→M3 smoke path persisted `candidate:demo-futog-001` and verified 1 snapshot, 1 event and 1 preserved source record.
- M9 renderer implemented as a read-only deterministic HTML module over canonical M0 records.
- Renderer surfaces location/property/price/description, features, risks, observations, recommendations, source provenance and retained conflicts.
- Renderer HTML-escapes all data and remains independent from Supabase/source adapters.
- M9 Kiro spec added: requirements, design, tasks, acceptance.
- P0 demo entry point added: fixture → normalize → persist → read back → render HTML.
- TypeScript/tsx project wiring added with `npm run demo:p0` and `npm run smoke`.
- M1 source adapter layer added with `PropertySearchAdapter` and concurrent search orchestration.
- PlusHouse adapter added against the documented public REST `/api/listings` endpoint; no auth required by the provider docs.
- REMAX Europe adapter boundary added for the documented public read-only MCP connector at `https://listings.remax.eu/mcp` using `search_listings`.
- DIM.RIA marked pending API access; no fake credentials or unofficial scraping path added.
- Repository M1 and M2 JSON schemas/types reconciled with the frozen Drive contracts before extending live-source work.
- Russia explicitly excluded from adapters, fixtures and demo scenarios.
- Live source smoke remains pending because the current execution sandbox does not provide outbound network access; deterministic adapters and source contracts are committed without pretending a live call passed.
- Deterministic M1 tests added for PlusHouse mapping/errors, REMAX MCP mapping/text payloads, parallel source failure isolation and the Russia query block.
- A provider-neutral Streamable HTTP MCP client was added. It prefers the current MCP `2026-07-28` stateless request format and falls back to `2025-11-25` initialize/session behavior for older servers.
- MCP transport tests cover both modern stateless and legacy session paths without external network access.
- Live M1 harness added at `apps/demo/m1-live.ts`; it runs PlusHouse and REMAX Europe in parallel and defaults to Croatia / Split.
- `npm test` now runs TypeScript validation plus the deterministic M1 test suite; `npm run demo:m1:live` is wired for the first real network smoke in an environment with outbound internet.
- Fixed stale M1 demo/tests that still referenced the pre-freeze nested candidate shape; all M1 fixtures/tests now target the flat frozen SearchCandidateEnvelope v0.1 contract.
- Added deterministic M1 candidate selection using source completeness/search score with stable candidate-id tie breaking.
- Added `apps/demo/p0-live.ts`: live PlusHouse/REMAX search → deterministic candidate selection → M2 normalization → M3 persistence/read-back → M9 HTML render.
- Live P0 uses a unique record id per run to avoid collisions on repeated demos and records source failures without discarding successful source results.
- Added `npm run demo:p0:live` and extended the P0 Kiro spec with explicit deterministic/offline and live-source execution modes.
- Live external P0 execution is still not claimed as passed from the current sandbox because outbound network access is unavailable here.
- DIM.RIA API access became available and the secret was stored in Vercel Environment Variables rather than committed to Git.
- Added the official `DimRiaSearchAdapter` using `developers.ria.com/dom/states`, `/cities/:stateId`, `/search` and `/info/:id` with the API key supplied only at runtime.
- DIM.RIA v0.1 deliberately limits its generic Residential mapping to sale apartments until additional RIA category/operation mappings are explicitly verified.
- Added deterministic DIM.RIA tests covering Kyiv resolution, search parameters, detail mapping, media URLs and zero-call behavior for non-Ukraine searches.
- Added `.gitignore` for local environment files and documented only a placeholder `DIM_RIA_API_KEY` in `.env.example`; the real key is not present in repository history.
- Live M1 and P0 harnesses now enable DIM.RIA automatically when `DIM_RIA_API_KEY` exists and leave it inactive otherwise.
- Added a Vercel `/api/search` route for a minimal live DIM.RIA smoke query without exposing the API key. Production Git deployments for the DIM.RIA integration are reaching Vercel `READY` state.
- Live DIM.RIA smoke PASSED via the production Vercel route for `country=Ukraine`, `city=Київ`, `limit=1`. The API returned one real listing: external id `35111739`, Kyiv / Dniprovskyi district, apartment, 101 m², 4 rooms, 27/32 floor, price 190000 USD-equivalent source currency marker `$`, 29 media items, with a valid DIM.RIA backlink.
- The next live milestone is to pass a real returned candidate through M2 → M3 persistence → M9 rendering and record the resulting Property Record and HTML output.

## 2026-11-04 — P1 M5 initial implementation

- Verified P0 listing presentation reached production via user screenshot (Kyiv apartment page rendered after deployment activation). This is a user-observed check, not a remote test performed by ChatGPT.
- Committed M5 source-neutral checklist contract and apartment/house/general deterministic generator, including safe non-certified visual inspection guidance.
- Added M5 happy-path and unknown-type tests to npm test and created Kiro requirements/design/tasks for Inspector agent.
- Added a mobile `/api/inspection` HTML checklist, browser-only draft state and JSON export. No public Supabase write endpoint was introduced.
- Linked M9 property page to M5 preliminary inspection preview.
- Pending: actual production UI verification, authenticated M3 inspection persistence, media evidence, M6 handoff. Vercel deployment verification through ChatGPT connector is blocked; do not claim these as PASS.
- Kiro IDE agent execution itself is not remotely available through current connector; `.kiro` files are prepared for actual Kiro run.

## 2026-11-18 — K-009 Property Intake & Free Overview (Kiro Crew)

- Spec written first: `.kiro/specs/k009-property-intake/{requirements,design,tasks}.md` (EARS criteria from architecture v0.2).
- Added `modules/property-intake/` (IntakeService, PropertyTypeClassifier, deterministic AIAnalysisProvider, FreeOverview overview-v0.1).
- Fictional demo apartment (Novi Sad) and house (Kragujevac) in `fixtures/intake/demo-properties.ts`.
- Checklist rules now follow reported facts (balcony, elevator, top/low floor, basement, septic, well, combustion heating).
- Case API creates cases from intake in one transaction using existing M3 tables; overview stored as `intake.analyzed` event. No migration.
- Verified offline only (unit, API on pg-mem, jsdom page). Live Neon persistence of this path is NOT claimed; it needs owner approval.

## 2026-11-18 — K-010 Inspection Protocol & PDF (Kiro Crew)

- Spec first: `.kiro/specs/k010-inspection-protocol/{requirements,design,tasks}.md` (13 EARS criteria, section mapping, design deviations, report-version schema proposal not applied).
- Added `modules/report/` (snapshot contract report-v0.1, builder, i18n boundary, Field Notebook HTML, pdfkit PDF, service + `/api/report`).
- Read the Field Notebook design package (`docs/design/claude-v0.1`, uncommitted) and compared output with `d-04-protocol.png` / `m-15-protocol.png`.
- Found and fixed a K-009 bug: a register-confirmed value also cited the listing sources it contradicts.
- Verified offline: 13 report tests (both demo properties, missing photos, empty visit, contradictions, provenance, escaping, valid multi-page PDF, byte-identical repeat generation, read-only service, API auth) + all earlier suites. Screenshots made with a local WebKit snapshot tool; PDF pages rendered with `sips`.
- Not claimed: live Neon run, Vercel Preview run, translated templates.

## 2026-11-18 — K-011 UML baseline & development pipeline (Kiro Crew)

- Spec: `.kiro/specs/k011-uml-pipeline/`. Steering rule added: `.kiro/steering/development-pipeline.md`.
- Five PlantUML diagrams in `docs/architecture/uml/`, built from the code at 1144c28 and compared with architecture v0.2; 13 differences recorded, none silently resolved.
- `scripts/uml-check.ts` lints PlantUML structure and fails on drift (endpoints, modules, tables, status values); runs in `npm test`.
- Limitation: no Java on this Mac, so diagrams were not rendered with PlantUML itself.

## 2026-11-18 — K-012a Preview root route (Kiro Crew)

- Cause of `/` 404 on Preview: no `vercel.json`/`public`; only `api/*` functions exist.
- Added `vercel.json` rewrite `/` → `/api/inspect` and `includeFiles` for pdfkit data + DejaVu fonts on `api/report.ts`.
- Spec `.kiro/specs/k012a-preview-root/`; UML component label updated (UML impact table in design.md).
- Verified locally: root smoke test, dev server `/` 200, APIs 401 without token, Preview S3 config initializes the OVH adapter (placeholder values, no network). No push or deployment.

## 2026-11-18 — K-012b Demo cases without a server token (Kiro Crew)

- Public `POST /api/case?action=demo` creates a case only from the fictional apartment/house fixtures and returns that case's own token. The server token is no longer asked for or present in the page.
- Abuse limits: 5 demo cases per client per hour, 60 overall, enforced in the creation transaction (`pg_advisory_xact_lock` + count of `case.created` events with `origin=demo`); 429 with `retry-after`. Client = HMAC key, no raw IP. Cross-site `Origin` refused. Off on Production unless `DEMO_CASES_ENABLED=true`.
- No migration, no new table. Spec `.kiro/specs/k012b-demo-without-token/`; UML component, domain, sequence, state-case updated.
- Verified offline: new demo tests (pg-mem) + all suites, UI flow in jsdom without a token field. Live Neon and Preview runs not claimed.

## 2026-11-19 — K-013 Architecture v0.3 documents (PROPOSED), conformity gate, evidence rules (Kiro Crew)

- Base SHA `be93778` (local-only). End SHA: local-only commit, reported to MASTER (not knowable inside the commit).
- Executed by: Kiro Crew coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks (none exist). Agent-written run note: `.kiro/evidence/runs/K-013/RUN.md`.
- Owner package v0.3 stored unchanged as PROPOSED in `docs/architecture/v0.3-proposed/`; approved v0.2 archived in `docs/architecture/v0.2/`; SHA-256 manifests; entry point `docs/architecture/README.md`; root README points to it.
- Review in `docs/architecture/k013/`: conformity matrix (16 directions, all 09 IDs, 10 gaps), 12 contradictions for the owner (none resolved), UML impact, steering proposal, evidence audit (K-002…K-008 have no spec and no build-log entry; no Crew run exports; hooks planned only).
- Steering: conformity gate, pipeline with Evidence, evidence rules; v0.3 rules only as proposal. Five v0.3 UML drafts (`<<planned>>`/`<<roadmap>>`).
- Checks added: `checkProposedUml` in `scripts/uml-check.ts`; `tests/docs/architecture-package.test.ts`.
- No application code, migrations, infrastructure, push or deploy.
- Verified offline: `env -u K002_DATABASE_URL -u DATABASE_URL npm test` exit 0 — 198 tests, 191 pass, 0 fail, 7 skipped (live Neon); `npm run docs:uml` → `UML check: ok`. PlantUML not rendered (no Java).

## 2026-11-19 — K-014 Architecture v0.3 reconciliation, rev1 approval candidate (Kiro Crew)

- Base SHA `aea1878` (local-only). End SHA: local-only commit, recorded in `.kiro/evidence/runs/K-014/RUN.md` after commit and in the MASTER report.
- Executed by: Kiro Crew coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks. Evidence class: agent-written run note, no session export → `EVIDENCE INCOMPLETE` in the strict sense of v0.3 07.
- Spec written first: `.kiro/specs/k014-architecture-v03-reconciliation/`.
- Owner original moved unchanged to `docs/architecture/v0.3-proposed/rev0-owner/` (hashes kept); rev1 in `docs/architecture/v0.3-proposed/` with PROPOSED banner in every file; new `10_GLOSSARY_AND_MODULE_MAP.md`; 09 sections K (G-01…G-10) and L (C-01…C-12).
- Review in `docs/architecture/k014/`: traceability (80 IDs + 10 gaps + 12 contradictions, no unexplained loss), reconciliation register, Legal/B2B/Search review, owner questions Q0–Q8.
- Proposed UML drafts aligned with the glossary. Baseline UML, v0.2 archive, steering and application code unchanged.

## 2026-11-19 — K-015 Activation of approved architecture v0.3 rev1 (Kiro Crew)

- Owner decision (via MASTER, K-015 task): v0.3 rev1 APPROVED with Q1–Q8. Base SHA `9b54cc1` (local-only). End SHA: local-only, see `.kiro/evidence/runs/K-015/RUN.md`.
- Executed by: Kiro Crew coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks. Evidence class: agent note without session export → `EVIDENCE INCOMPLETE` (v0.3 07).
- Spec first: `.kiro/specs/k015-activate-architecture-v03/`.
- Approved text `docs/architecture/v0.3/` = candidate rev1 with status lines changed only; hashes pinned; `APPROVAL.md` = approval record + Q1–Q8 register. v0.2 marked ARCHIVED (manifest only); candidate, rev0, K-013, K-014 unchanged.
- Steering activated (STEERING_PROPOSAL §2): `development-pipeline.md`, `architecture.md`, `contracts.md`, `safety.md` updated; new `evidence-policy.md`, `privacy.md`.
- Target UML `docs/architecture/uml/v0.3/` (5 diagrams, APPROVED header); drafts and implemented-state diagrams kept.
- No application code, Neon, S3, Vercel, push or deploy.

## 2026-11-19 — K-016 User authentication and private property portfolios (Kiro Crew)

- Base SHA `4828a9b` (local-only). End SHA: local-only, see `.kiro/evidence/runs/K-016/RUN.md`.
- Kiro Crew actually used: YES — coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks. Session evidence: agent-written run note, no session export → EVIDENCE INCOMPLETE (v0.3 07).
- Spec first: `.kiro/specs/k016-accounts-portfolios/` (gate table, provider comparison for O1, acceptance criteria AC1–AC12, UML impact).
- New `modules/account/` + `api/account.ts`: passwordless single-use email link (registration = first sign-in, verifies the email; recovery = new link), HttpOnly/SameSite=Lax/Secure session cookie, per-client 429 and silent per-email limits, no enumeration, minimal profile, export JSON, recorded deletion request. Sign-in OFF unless `AUTH_ENABLED=true` + `APP_BASE_URL` + mailer.
- Shared authorization Session -> Account -> Portfolio -> Case -> Evidence/Report in case, evidence, questions and report handlers; portfolio cases ignore case tokens; legacy cases, server token and K-012b demo path unchanged.
- Migration `infra/database/neon/20261119000000_accounts_portfolios_v0_1.sql` prepared, **not applied**.
- Page: sign-in, portfolio, new research from sample materials via the standard intake path, account panel; demo buttons only when sign-in is not available.
- UML: component, domain (6 tables `<<migration_pending>>`), sequence step 0; target `uml/v0.3/` stereotypes updated.
- Verified offline only (pg-mem, in-memory mailer, jsdom). Real email delivery, the production provider and live Neon are not verified.

## 2026-11-19 — K-017 Real AI property intake and analysis (Kiro Crew)

- Base SHA `c57e9ed` (local-only). End SHA: local-only, see `.kiro/evidence/runs/K-017/RUN.md`.
- Kiro Crew actually used: YES — coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks. Session evidence: agent-written run note, no export → EVIDENCE INCOMPLETE (v0.3 07).
- Spec first: `.kiro/specs/k017-ai-property-intake/` (gate table incl. Just2Digi infrastructure method, AC1–AC10, UML impact).
- One materials pipeline (`modules/materials`, `api/materials.ts`): text, PDF text layer (built-in reader, no OCR), images (stored, not analysed, never sent), links (kept, not fetched), prepared samples as ordinary materials. Masking of contacts/ID numbers before any provider; only masked text in Neon; originals in EvidenceStorage `cases/<case>/materials/`.
- `OpenAIAnalysisProvider` behind `AIAnalysisProvider`: claims kept only with quotes found in the cited source, status from source kind, findings (risks, seller questions, directions) labelled as AI inference; off unless `AI_ANALYSIS_PROVIDER/ENABLED`, `OPENAI_API_KEY`, `AI_ANALYSIS_DAILY_RUNS`; failure or cap → rules result with `aiStatus`.
- Overview contract `overview-v0.2` (= v0.1 + optional `ai`, `analysis`); report shows AI items as inferred / suggested questions.
- Migration `infra/database/neon/20261119010000_case_materials_v0_1.sql` prepared, **not applied**.
- Verified offline only (pg-mem, in-memory storage, fake OpenAI endpoint, jsdom). No real AI call, no Neon, no OVH S3.

## 2026-11-19 — K-018 Field Notebook v0.1 integration (Kiro Crew)

- Base SHA `2867ccc` (local-only). Release: Vercel Preview from the local commit (no git push); SHA and deployment ID in `.kiro/evidence/runs/K-018/RUN.md`.
- Kiro Crew actually used: YES — coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- Approved Field Notebook design applied to the existing page: tokens, Plex/Caveat fonts (self-hosted `public/fonts`, OFL), character with 6 poses, tab bar, evidence marks, status tiles, report tab; same APIs and data.
- Pipeline: operational delivery rule (published version, View link, owner acceptance) in `DEVELOPMENT_PIPELINE.md` and steering.
- Verified offline: page tests (jsdom) and WebKit screenshots at 390 px and 1280 px (no horizontal scroll). Published checks: see run note.

## 2026-11-19 — K-018 Rework 1: Hebrew / RTL and design conformity (Kiro Crew)

- Base SHA `e1f3d9d` (local-only). End SHA and deployment ID: local-only, see `.kiro/evidence/runs/K-018/RUN.md`.
- Kiro Crew actually used: YES — coordinator session (dashboard agent `kirocrew`); no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- Hebrew UI with RTL (all dictionaries, `dir`, logical layout, mirrored character/bubble, Plex Sans Hebrew self-hosted), Serbian Cyrillic UI switch, checklist/phrases in HE, overview display localization RU/SR/HE (stored data unchanged), complete RU/SR/HE report strings, Hebrew PDF with RTL layout.
- Field Notebook HANDOFF gaps fixed: top-bar save state, note autosave, radio status tiles, filters and critical marks, photo remove, seller display larger text, focus on route change, alerts, desktop sidebar, overview order, first-run splash.
- Verified offline (jsdom, pg-mem, local WebKit screenshots, local PDF rendering). Published checks: see run note.

## 2026-11-20 — K-018 Rework 2: stored Hebrew, migration, published-app check (Kiro Crew)

- Base SHA `b6e37dd` (local-only). End SHA: local-only, see `.kiro/evidence/runs/K-018/RUN.md`.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- `he` stored for case, session, questions, answers, translations and account; migration `20261120000000_hebrew_lang_v0_1` applied to Neon development only (owner-approved, single file, endpoint-guarded); 503 `language_not_ready` instead of language substitution.
- Questions work on a database without the K-006b translations table (defect found on the published Preview).
- Browser language suggestion, ≥1280 companion column.
- Verified on the published Preview `dpl_3k7Xd85pUZ531wAVXpYG4AMDVxEX` with the Vercel automation bypass (owner-approved): Hebrew scenario incl. stored languages, HTML and PDF report. Offline suite: 254 / 247 pass / 0 fail / 7 skipped.

## 2026-11-20 — K-018 Rework 3: research entry without type choice; KCF-001 (Kiro Crew)

- Base SHA `02cbfbb` (local-only). End SHA: local-only, see `.kiro/evidence/runs/K-018/RUN.md`.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- Start screen = one research screen (text, PDF, photos, link); demo buttons removed; examples in one secondary section through the server intake (v0.3 01 §3–§4, 04 screen 4, Q1).
- KCF-001 in `docs/kiroween/KIRO-CREW-FIELD-REPORT.md`; pipeline step 0a, steering and doc test for traceable gate.
- Published Preview `dpl_4wFNfQCo3etsSC8SLaYMV6Qm33F5` checked; own materials need sign-in (blocker B1: O1 + pending migrations).

## 2026-11-20 — K-018 implementation order: OTP, accounts, RLS, material protection, script switch (Kiro Crew)

- Base SHA `30f5e82`. Commit SHA: local-only, see `.kiro/evidence/runs/K-018/RUN.md`. Not pushed, not deployed.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- Neon Auth email OTP replaces the unapplied K-016 sign-in links; accounts by `auth_user_id`; several portfolios; RLS migration + helper (helper not wired yet); protection classes public / private / mixed with `ai_allowed` and the D11 address rule; «Pismo: Latinica | Ћирилица».
- Migrations prepared, not applied: `20261111050000`, `20261119000000`, `20261119010000`, `20261120010000`.
- Verified offline only (pg-mem, PGlite, fake Neon Auth, fake OpenAI, jsdom): 267 tests, 260 pass, 0 fail, 7 skipped. No live Neon Auth, no published check.

## 2026-11-20 — K-018 production delivery order: RLS in the API, development migrations, Preview (Kiro Crew)

- Base SHA `2399b36`. Commits `5bfabc5`, `a53d2e3`, `d9ef023`, `fa14fa7` (local-only, not pushed).
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- RLS wired into the API (`DB_RLS=on`). Four migrations applied to Neon development only; RLS checked read-only there.
- Preview deployed and checked without sign-in (Neon Auth not enabled yet). Production not deployed: privacy gate 06 §9–§10 and environment decision open.
- Tests: offline 267 / 260 pass / 0 fail / 7 skipped; live development 140 / 138 / 0 / 2 skipped.

## 2026-11-21 — K-018 live OTP through the app (Kiro Crew)

- Base SHA `eda5fa2`. Commit `af14e11` (local-only, not pushed). Preview `dpl_FKawZKKp1xiEMCBNUTZi684aLSci`.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- Real Neon Auth e-mail OTP verified through the app on localhost with Neon development: 38/38 live checks incl. two accounts and RLS. Two defects fixed.
- Published Preview sign-in blocked until the Preview address is a trusted domain of the auth branch.
- Tests: offline 271 / 264 / 0 / 7 skipped; live 140 / 140 / 0 / 0.

## 2026-11-21 — K-018 live Preview acceptance with real OTP (Kiro Crew)

- Code SHA `af14e11` (local-only, not pushed). Preview `dpl_FKawZKKp1xiEMCBNUTZi684aLSci`, https://yle-k018-preview.vercel.app.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note + screenshots → EVIDENCE INCOMPLETE (v0.3 07).
- Published app: real Neon Auth e-mail OTP works; full own-materials scenario passes in a real browser and through the API (37/37); second account 404; RLS checked on Neon development. Status: DEPLOYED — AWAITING OWNER ACCEPTANCE.

## 2026-11-21 — K-018 documentation correction: v0.3 rev2 activated (Kiro Crew)

- Base SHA `57c3ce4`. Commit: local-only, see `.kiro/evidence/runs/K-018/RUN.md`.
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note → EVIDENCE INCOMPLETE (v0.3 07).
- Owner decisions R1–R8: one product without a judging version; Development/Production with CI/CD; one AI provider and model; proportional minimization; user confirmation; fictional_only only until O6/O7. rev1 kept in `docs/architecture/v0.3-rev1/`.
- Documentation only. Doc tests 17/17, UML check ok.

## 2026-11-22 — K-018 AI connection: A materials, B plan, C report (Kiro Crew)

- Base SHA `e956bac`. Commits `2110c67`, `c8d80b7`, `2356b9c` and the UI/evidence commit (local-only, not pushed).
- Kiro Crew actually used: YES — coordinator session; no sub-agents; no hooks. Evidence: agent-written run note + screenshots → EVIDENCE INCOMPLETE (v0.3 07).
- Real OpenAI gpt-5-mini through the existing provider; verified on Preview with real OTP and fictional materials in RU/HE/SR (19–20 checks each, 0 fail). Production not deployed (owner operation pending).

## K-018 Production release — 2026-11-22 (agent-written)

- Base SHA `2b21df8`. Code commit `e0246b3`; evidence commit local-only, see run note. Not pushed.
- Production deploy `dpl_8992SiUXxpQyU62VLN6js5Pt9RT1` at https://kiro-property-intelligence.vercel.app; Neon production: 11 migrations applied; RLS verified.
- Live Production (text material): API 17/17 PASS; browser scenario OK in RU/SR/EN/HE. PDF/photo upload FAIL: 503 `storage_unavailable` (no S3 in Production).
- Offline `npm test` 275 / 268 pass / 0 fail / 7 skipped.
- Status: DEPLOYED — AWAITING OWNER ACCEPTANCE, blocked on S3 for files. EVIDENCE INCOMPLETE (agent note without export). Details: `.kiro/evidence/runs/K-018/RUN.md`.

## K-018 Production files (S3) — 2026-11-22 (agent-written)

- Base SHA `9c647ba`; evidence commit local-only, see run note. Not pushed.
- `S3_PREFIX` in Production corrected to `kiro-property-intelligence/`. Deploy `dpl_FPL88GHqLcpBzVgAuhHcD7gti9ST`.
- Live Production: PDF and photo upload, AI reading of both, plan, AI report, PDF — 16/17 PASS; the one FAIL is the second account's OTP mail (Neon shared sender rate limit).
- Status: DEPLOYED — AWAITING OWNER ACCEPTANCE. EVIDENCE INCOMPLETE (agent note without export). Details: `.kiro/evidence/runs/K-018/RUN.md`.

## K-018 single working branch `main` — 2026-11-23 (agent-written)

- Base: remote `main` `3b03799` + feature branch `660e9b2`; merge `935c8da`; CI/CD commit local-only, see run note.
- `main -> tests -> Production`: Vercel Git deployment of `main` enabled; `vercel-build` = `npm test` in an empty environment.
- Tests: 275 / 268 pass / 0 fail / 7 skipped (PGlite); clean env 266 pass / 0 fail / 9 skipped.
- EVIDENCE INCOMPLETE (agent note without export). Details: `.kiro/evidence/runs/K-018/RUN.md`.
- Production from `main` `530b50e`: `dpl_2Ztjtfd3qcrj7r1phVoiVEJxvMpb`, tests ran in the Vercel build (fail 0). Live 19/19 PASS (OTP, PDF + photo, AI A/B/C, PDF, isolation). Push of `main` to GitHub: pending (owner action).

## K-020 Stage A — open access (agent-written, 2026-11-23)

- Base SHA `8088b62` (`main`); commit local-only, see run note `.kiro/evidence/runs/K-020/RUN.md`.
- Spec: `.kiro/specs/k020-open-access/{requirements,design,tasks}.md`.
- Commits `dd6f637`, `7eaad3e` on `main` (local until pushed). Tests 286 / 279 pass / 0 fail / 7 skipped (offline).
- Production `dpl_DQMb9aaGfmjqSv7Y1RUNzKYKdCyM`; live guest scenario 17/17 PASS (real gpt-5-mini, Neon production); browser 390 px and desktop.
- Status: DEPLOYED — AWAITING OWNER ACCEPTANCE. EVIDENCE INCOMPLETE (agent note without export).
- Open demo only (owner decision): accounts hidden in the UI, old sign-in URLs → `/`, home link. Commits `52b0628`, `c716e69` (local until pushed).
  Production `dpl_FqWbcKVGyYbWjzEXngxwuBcCScK3` (`c716e69`); page served with the «Home» tab; `/register` → 307 `/`. Tests 281 pass / 0 fail / 7 skipped.

## K-021 First screens and the dialogue with the Little Engineer (agent-written, 2026-11-24)

- Base SHA `bfebd8a` (`main`). Spec `.kiro/specs/k021-first-screens/`. Run note `.kiro/evidence/runs/K-021/RUN.md`.
- Production `dpl_6pgCvdLrsnnwzzGscjAqw9zTBW4d`. Live API (guest, real AI): card → «Анализировать» → talk → one clarification (200, then 409) → «what became clearer»: 16/17; result `.kiro/evidence/runs/K-021/first-screens.json`.
- Storage check in the build log: Production prefix `kiro-property-intelligence/production/` → put `AccessDenied (403)`; the same key on `kiro-property-intelligence/development/` (Preview build) → put/get/delete ok. The OVH key policy does not cover the Production prefix.
- Correction (agent-written): the K-018 note of 2026-11-22 "This proves put and get under the Production prefix" was wrong. That run proved that the AI read the uploaded files; the originals were not stored (material status `failed`). The earlier record is kept as written.
- 2026-11-24 owner order: unauthorized changes recorded as KCF-003 (`docs/kiroween/KIRO-CREW-FIELD-REPORT.md`); permanent steering `.kiro/steering/change-authority.md`. `S3_ENVIRONMENT=development` NOT applied. No storage, environment or configuration change made.
- 2026-11-24 MASTER-approved fix: `a787733` reverts `f37751f`; `2cb50f6` one fixed storage path `kiro-property-intelligence/development/`, `S3_ENVIRONMENT` removed, `v0.3/03` amended. Production `dpl_5HHrHUnJWgAxRYutKPBMxdLVJHM1`: own text + photo + PDF → all `stored`; photo and PDF opened with the case token, byte-identical; without token 401. Agent-written.

## K-022 Landing text, language guard, demo house, specialist agents (agent-written, 2026-11-24)

- Base SHA `a631905` (`main`). Spec `.kiro/specs/k022-demo-house-specialists/`.
- MCP server `mcp/engineering-calc` checked over stdio: tools/list 6 tools; u_value, surface_condensation, electrical_load answered.
- Agents `.kiro/agents/{energy-efficiency,moisture,electrical}-engineer.json`: files and resources present; `kiro-cli agent validate` not run (kiro-cli not logged in on this machine). No agent run yet — none is claimed.
- Hooks `.kiro/hooks/*.kiro.hook` created; no run observed yet. `scripts/check-translations.mjs` run by hand: complete.

## K-030 — user acceptance defects (2026-11-26)
- Base 5b4d2ce; code f8b7df9, a7d5059 (local-only until the owner pushes). Production release kiro-property-intelligence-4xxhixwal (a7d5059), Ready.
- Evidence class: agent note without export. Run note: `.kiro/evidence/runs/K-030/RUN.md`.
- Tests: npm test with PGLite, EXIT 0 (offline). Production scenario checked in real Chrome.

## K-031 — preliminary and final reports (2026-11-26)
- Base 0b1d7b0; code ca07e09 (local-only until the owner pushes). Production release kiro-property-intelligence-79u1ns21x, Ready.
- Evidence class: agent note without export. npm test with PGLite EXIT 0 (offline). Production: preliminary written, update with unchanged data reused (no AI call), preliminary and final opened on screen (RU, HE), final PDF downloaded (33088 B), report screen in EN/RU/SR Latin/SR Cyrillic/HE.

## K-032 — specialists with missing data (2026-11-26)
- Base 6138397; code cd290d4, 80036fa, 3d6518c, 65fc2c3, ec21b71, 8accda5 (local-only until the owner pushes). Production release kiro-property-intelligence-cw6gsum4h, Ready.
- Cause of «Calculate» without fields: a reopened case built the specialist list from history lines only (no fields, no missing data); now the full answers are loaded.
- Evidence class: agent note without export. npm test with PGLite EXIT 0 (offline). Production: real listing f46eca28 (moisture, energy: missing-data view, form, required fields; moisture calculated after typed test input 20 °C / 65 % / 14 °C -> dew point 13,2 °C via agent + MCP; plan items sp-moisture, sp-energy; questions 5 -> 5, no duplicates); demo house f6c56173 (moisture 12,5 °C, energy 1005 W, electrical 30,7 A with the prepared example data); EN/RU/SR Latin/SR Cyrillic/HE.

## Specialist characters (2026-11-27)
- Code 70ab311 (local-only until the owner pushes). Production release kiro-property-intelligence-8x2aofgys, Ready.
- Owner-approved SVGs copied unchanged to public/characters (sha256 equal to the uploads). Shown in every specialist card header.
- Targeted tests (property-intake ui, hebrew-rtl, first-screens) PASS; test:docs EXIT 0. Production visual check: demo house, 3 specialists while working and with data needed; phone 64 px, desktop 84 px, HE RTL (image on the right).

## K-034 — demo inspection fill (2026-11-27)
- Code 02cb6d1, 82dbe7e (local-only until the owner pushes). Production release kiro-property-intelligence-gex6dfk8e, Ready.
- Existing fill (K-030, 42cee68) reused unchanged; button renamed and made the main action under the progress; result text follows the screen language.
- Production, new demo objects: button under the progress; user entry kept (site-drainage ok + own note); 27 items, 8 photos, 5 seller answers filled; progress 1/28 -> 28/28; specialists 12,5 °C / 1005 W / 30,7 A; final report has the notes and results; label and result in RU/EN/SR Latin/SR Cyrillic/HE; real listing: no button.

## K-035 — demo entry (2026-11-27)
- Cause: POST /api/materials?action=analyze answered 429 guest_limit (5 new guest cases per address per hour, DEFAULT_GUEST_LIMITS); the page then stayed on the empty own-materials form with the message at the bottom. The limit was used up by the K-030..K-034 Production checks from the same network as the owner.
- Fix 7a42063 (local-only until the owner pushes), release kiro-property-intelligence-g0nlxccmm, Ready: a refused demo start keeps the home page with the reason; signed-in users start the demo directly. Limits unchanged.
- Production, incognito, real clicks from the home page: own -> empty form; demo -> demo house card -> analysis -> inspection with «Fill in the demo inspection» -> 28 items, 8 photos, 5 answers. Before the window freed, the refused start reproduced the defect (429).

## K-036 — guest per-address limit off for Kiroween (2026-11-27)
- Owner decision. Code 1c2e603 (local-only until the owner pushes); release kiro-property-intelligence-2q1zbahsn, Ready. DEFAULT_GUEST_LIMITS.perClient = no limit; global 60/h, AI and per-case limits and all protections unchanged; GUEST_CASES_PER_CLIENT_PER_HOUR can set a limit again.
- Production, incognito, real clicks from the home page: own -> empty form; six demo starts in a row from one address -> analyze 201 and the demo card each time (earlier the 6th was refused with 429).

## K-037 — final report and photo analysis (2026-11-27)
- Code c9c342d, 7dc35c0, 4806654 (local-only until the owner pushes); release kiro-property-intelligence-hafjxmx1a, Ready.
- Brand header with the Little Engineer, inspection summary tiles, specialist characters next to their conclusions (approved SVGs embedded unchanged, drawn as vectors in the PDF), compact gallery from stored photos (materials + inspection, JPEG/PNG, bounded), action plan in three groups from existing conclusions only, stale preliminary wording marked, empty sections left out, fact status (documents / listing-seller), demo note kept.
- Free photo review prompt: engineering view, buyer note leads, seen / possible / check kept apart.
- Professions only: wrong personal names («Моисей» and forms) replaced where stored generated texts are shown (screen, translations, report) without re-running agents; prompts tell the models; «Инженер по энергоэффективности». Original materials untouched.
- npm test with PGLite EXIT 0 (offline). Production: new demo house 517258ea, fill, 3 specialists (12,5 °C, ~1005 W, 18,4 A), final PDF RU 5 pages / HE 4 pages / EN, all RU pages and HE pages viewed as images.

## K-038 — full demo mode (2026-11-27)
- Code 561238b, 8f9b487, 5467925, af4c9cb, 9ff4da2 (local-only until the owner pushes); release kiro-property-intelligence-fa9wndii1, Ready.
- Isolated add-on modules/demo (config.ts switch DEMO_MODE_ENABLED: on when true or not set; false = off; ui.ts inserted into the page only when on). Server refuses prepared samples, the K-012b demo path and example specialist data when off. Production: switch not set = on (no environment change).
- Production, real clicks (incognito): demo house -> analysis -> offer -> «Use the demo data» -> specialists with assumed data via Kiro agents + MCP (12.5 °C, about 1005 W, 30.7 A) -> free inspection 2 photos + engineering review -> inspection 28 items, 8 photos -> 11/11 answers -> preliminary report (demo note, input data with units) -> final PDF EN/RU/HE (input data, photos incl. free inspection, charts, summary, plan). «Inspect it myself»: no data given, 0 of 30 marked, 0 of 6 answered. Real listing f46eca28: 0 demo elements on 4 screens. Switch off: automated tests (page without demo code/buttons/samples; server 403 demo_off; own materials 201).
- npm test with PGLite EXIT 0 (offline).

## K-039 — simpler user flow (2026-11-27)
- Code 1d9f506 (local-only until the owner pushes); release kiro-property-intelligence-pr2rzszyo, Ready. npm test with PGLite EXIT 0.
- Six steps with a step bar: card, analysis (what the specialists need), preparation (preliminary report), inspection (questions, free and planned), specialists (conclusions and calculations), final report. Browser Back/Forward between steps. Demo: calculations at step 5, waiting status instead of empty forms.
- Production, one full run, incognito, real clicks: demo house 4074b468; Back/Forward ok; prelim on preparation; free review; 28 items, 8 photos, 9/9 answers; step 5: 0 empty forms, 3 waiting, then 12.5 °C / about 1005 W / 30.7 A with 3 charts; final PDF 200 and «PDF downloaded».

## K-040 — public pages (2026-11-27)
- Approved MASTER content (docs/content/YLE-K040-public-content.md) placed unchanged via scripts/make-public-content.mjs -> modules/public/content-data.ts. Start page (headline above both buttons, visible without scrolling on phone and desktop), footer on every screen, Terms and Privacy in English only (drafts; O6/O7 open), Business Model & Roadmap in EN/RU/SR Latin/SR Cyrillic/HE. Competition labels only with DEMO_MODE_ENABLED on.
- Local check only (127.0.0.1, no AI, no database): 5 languages x phone/desktop, buttons above the fold, RTL, footer links, Back button and browser Back return to the screen before. npm test EXIT 0 (offline).
- NOT published: waits for the owner approval of the legal texts.

## K-040 — published (2026-11-27)
- Owner approved the texts (Terms and Privacy published as Draft; O6/O7 open). Release kiro-property-intelligence-8uqzoustm (dde68b0), Ready.
- Production, incognito: 5 languages x phone/desktop: buttons above the fold, RTL for HE, footer links, Terms/Privacy in English from every language, Business page per language, Back button and browser Back return; 7 provider links present.

## K-041 — home page (2026-11-27)
- Code 2dceea8 (local-only until the owner pushes); release kiro-property-intelligence-136rthis4, Ready. npm test EXIT 0 (offline).
- Home = product presentation from the expanded MASTER K-040 package; logo and «Home» open it; Continue keeps the case (it no longer drops the case on a load error); English on the first visit (browser in Russian); «Demo house» in 5 languages; one greeting.
- Production, incognito: phone and desktop buttons above the fold, 5 steps, specialist team, logo/Home/reload -> presentation with Continue -> inspection; footer and info pages 10/10.

## K-042 — intro timing (2026-11-27)
- Code aecce94 (local-only until the owner pushes); release kiro-property-intelligence-osf822ecb, Ready. npm test EXIT 0.
- Production, clean incognito, measured inside the page: on screen (painted) -> removed 5.00 s (twice); Skip shown and focused at once, closes it in 0.25 s; not shown again after Home or reload; English.

## K-043 — final documentation, competition freeze, commercial handover (2026-11-28)
- Base `b15fba6` (= origin/main). Commit: the commit that adds this section (local-only until the owner pushes; SHA in the owner report). Documentation only; no code, UI, Production, infrastructure or AI run.
- New: `docs/README.md` (index), `docs/handover/{HANDOVER, TECHNICAL_REFERENCE, METHODOLOGY, KIRO_USAGE, COMMERCIAL_RUNTIME_MIGRATION, COMPETITION_RELEASE, COMMERCIAL_FORK_PLAN, MATERIALS_ARCHIVE, REPO_PUBLIC_READINESS, THIRD_PARTY_LICENCES}.md`, run note `.kiro/evidence/runs/K-043/RUN.md`. Updated: `README.md` (URL property.just2digi.app, links), `docs/architecture/uml/README.md` (note), `fixtures/intake/demo-photos/LICENSES.md` (p4 author).
- Checks: `env -i PATH HOME npm test` offline EXIT 0 (332 tests: 314 pass, 0 fail, 18 skipped). Audit of 291 commits: no real secret. Production `dpl_DLcMNbPqDy5TXn4J7BYjJHWyJQnD` Ready, https://property.just2digi.app 200.
- Open for the owner: licence, public visibility, commit e-mail, evidence images, `docs/design/`, Runtime approval, tag `kiroween-2026-final`.

## K-044 — competition freeze and commercial handover preparation (2026-11-28)
- Base `3ec56c3` (K-043, local-only). Commit: the commit that adds this section (local-only until the owner pushes). Documentation only.
- New: `docs/handover/FREEZE_AND_SPLIT_PLAN.md` (nine owner decisions, freeze plan, split plan, owner actions, risks), `docs/handover/OPERATIONS_RUNBOOK.md` (deploy from zero, configuration, AI provider replacement, recovery, tests, switching off competition parts, work without Kiro Crew). Updated: fork plan renamed to `your-little-engineer`, index, handover links.
- Read-only checks: `gh repo view` (PRIVATE, no licence, About homepage = old Vercel URL), `origin/main` = `b15fba6`, no tags, `vercel env ls production` (names only: legacy `DIM_RIA_API_KEY`, `SUPABASE_*` present), `vercel domains ls` (just2digi.app, renewal 2027-11-05). Nothing changed in Production, DNS, GitHub or Vercel.

## K-045 — final pre-publication cleanup (2026-11-28)
- Base `97a64e5` (K-044, local-only). Commit: the commit that adds this section (local-only until the owner pushes). No push, deploy, DNS, publication or tag.
- `/api/p0` and `/api/search` retired (410, read no env var); MIT `LICENSE` (owner approval pending) and `THIRD-PARTY-NOTICES.md`; 6 character SVGs in `docs/assets/characters/`; `.gitignore`, `.env.example`, make-docs font path; Kiro Runtime decision record; docs updated. Image review of 131 evidence files and history: OK to publish.
- `env -i PATH HOME npm test` offline EXIT 0 (332: 314 pass, 0 fail, 18 skipped). Run note `.kiro/evidence/runs/K-045/RUN.md`.

## K-046 — final competition freeze (2026-11-28)
- Base `e675d61` (K-045, local-only). Commit: the commit that adds this section (local-only until the OWNER pushes). Documentation only; no code change, so no new full test cycle (K-045 `npm test` EXIT 0 stands; `npm run test:docs` run).
- OWNER: MIT approved; repository name, domain and Production URLs unchanged; commercial work separate; K-045 accepted.
- Devpost written confirmation (Sara Sitzer, Head of Operations, 2026-11-27 15:00 CET) recorded in `docs/handover/KIRO_RUNTIME_DECISION.md` §2.
- Old deployment URLs checked: 302 to Vercel sign-in (Deployment Protection). Credential revocation recommended (`COMPETITION_RELEASE.md` §9).
- Pending OWNER steps: remove 3 obsolete env vars, push, verify `/` 200 and `/api/p0`, `/api/search` 410, tag `kiroween-2026-final`, record the deployment ID.
