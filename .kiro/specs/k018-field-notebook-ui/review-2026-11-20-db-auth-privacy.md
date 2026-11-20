# K-018 continuation — review 2026-11-20: database, email OTP, agency access, anonymization, localization

Agent-written review (Kiro Crew coordinator, session `chat-2-1794408326`). Read-only: no migration, no sign-in change, no secret,
no deploy. Base SHA `1a7d6b6`.

## A. Document Conformity Gate

Read for this review: `docs/architecture/v0.3/` README, 01, 02, 03, 04, 05, 06, 08, 09, 10 and `APPROVAL.md` (Q1–Q8);
`docs/architecture/DEVELOPMENT_PIPELINE.md`; `.kiro/steering/{development-pipeline,architecture,contracts,privacy,safety,evidence-policy}.md`;
specs K-016, K-017, K-018; `docs/architecture/uml/domain.puml`, `uml/README.md`; Field Notebook `HANDOFF.md` §4–§6, `prototype/app.js` (language screen), `prototype/i18n.js`;
all 9 files in `infra/database/neon/`; code `modules/account/*`, `modules/materials/*`, `modules/property-intake/privacy.ts`;
CheckOpp Core (read-only, `gh api`): `docs/adr/0002-stage2-email-otp.md`, `lib/server/auth.ts`, `app/api/auth/[...path]/route.ts`, `package.json`.

| Task requirement | Document § | Approved decision | Conformity | Action |
|---|---|---|---|---|
| Real DB schema before any migration | 03 «Сущности и права», «Не навязывать концептуальные таблицы…»; 09 §«Не выполнять миграции схемы аккаунтов/организаций» | conceptual model; tables only after reconciliation + migration approval | OK | read-only catalog query on development; no migration |
| Email OTP, no Magic Link | 01 §3 «Вход через понятный механизм: регистрация, вход, восстановление и email»; 09 O1 «провайдер — после проверки возможностей Neon»; owner decision 2026-11-20 (this task) | the mechanism was not fixed in v0.3; O1 open; owner now fixes "6-digit email code, no magic link" | **CONFLICT with K-016 code** (K-016 built magic link) — not with v0.3 | plan only (C); K-016 link flow must not be enabled |
| Email kept for the fiscal receipt | 01 §3 «последующую отправку фискальных документов»; 09 P12, §131 п.2; 06 §3, §5 | email is the account identity; fiscal data separate flow, isolated retention | OK (accounts.email) / GAP fiscal (roadmap) | record GAP |
| No OTP codes in the app DB/logs | 06 §4 «не логировать… секреты»; privacy steering | — | OK with Neon Auth (codes kept by Neon) | in plan |
| Agency login, org account, staff, roles | 01 §2, §5a «Agency Portal — roadmap»; 03 «Organization 1--* OrganizationMembership [B2B roadmap]»; 04 «Agency Portal»; 09 P06, A20, D06, E06, O11 | B2B is **roadmap**; O11: «проектировать концептуально сейчас, реализацию держать в Stage 5» | GAP (concept not designed), no conflict | report D; no implementation |
| Private vs organization portfolio, reuse, consent | 01 §6; 06 §4 «Reuse», §6 п.8; 09 P18 | four separate entities; reuse = separate permission + agreement | GAP (roadmap) | report B/D |
| Anonymization path | 06 §4; privacy steering | pseudonymization ≠ anonymization; minimal set to AI | partial (see E) | report E; no external calls |
| «Ћир» label | HANDOFF §5 «Serbian script toggle (Latinica / Ћирилица)»; prototype `R.language` | segmented control on the language screen with legend «Pismo / Serbian script» | **deviation** (abbreviation in header) | report F; no redesign |
| KCF-002 + credits | MASTER task; pipeline steering (field report) | — | OK | KCF-002 written; credit data only where a source exists |

Result: no conflict with the approved architecture. One conflict between the new owner decision (OTP, no magic link) and the
K-016 implementation; the K-016 link flow stays OFF. B2B is roadmap: nothing is built, the concept gap is reported.

## B. Database architecture

### Tables by migration and real state on Neon development (read-only query 2026-11-20, `scripts/neon-schema-report.ts`)

| Migration | Tables | On development |
|---|---|---|
| `20261111000000_property_memory` | properties, property_sources, property_events, property_snapshots, property_conflicts | applied |
| `20261111010000_inspection_case` | inspection_cases, inspection_sessions, case_checklist_items, inspection_evidence, visual_observations, seller_questions, seller_answers, renovation_estimates, captured_documents, expert_review_packages, inspection_reports, case_events | applied |
| `20261111020000_guided_inspection` | +access_hash, +element/title_i18n/guidance_i18n/basis | applied |
| `20261111030000_photo_evidence` | +size_bytes/status/deleted_at/storage_backend/storage_removed | applied |
| `20261111040000_seller_questions` | +status/version/updated_at/deleted_at, +verification | applied |
| `20261111050000_seller_translations` (K-006b) | seller_translations | **prepared, not applied** |
| `20261119000000_accounts_portfolios` (K-016) | accounts, auth_sessions, auth_email_tokens, client_portfolios, portfolio_entries, account_deletion_requests | **prepared, not applied** |
| `20261119010000_case_materials` (K-017) | case_materials, ai_analysis_runs | **prepared, not applied** |
| `20261120000000_hebrew_lang` | language CHECKs + 'he' | applied (owner-approved 2026-11-20, 4 tables present) |

Rows (estimates): properties ~3, inspection_cases ~3, case_checklist_items ~172, case_events ~42; others ~0.

### Keys and relations (designed; ★ = not on development)

```mermaid
erDiagram
  properties ||--o{ property_sources : has
  properties ||--o{ property_snapshots : has
  properties ||--o{ inspection_cases : "property_id"
  inspection_cases ||--o{ inspection_sessions : case_id
  inspection_sessions ||--o{ case_checklist_items : session_id
  inspection_cases ||--o{ inspection_evidence : case_id
  case_checklist_items ||--o{ inspection_evidence : item_id
  inspection_cases ||--o{ seller_questions : case_id
  seller_questions ||--o{ seller_answers : question_id
  seller_questions ||--o{ seller_translations : "★ question_id"
  inspection_cases ||--o{ case_events : "overview, history"
  inspection_cases ||--o{ case_materials : "★ case_id"
  accounts ||--o{ auth_sessions : "★"
  accounts ||--|| client_portfolios : "★ owner_account_id unique"
  client_portfolios ||--o{ portfolio_entries : "★"
  portfolio_entries ||--|| inspection_cases : "★ case_id unique"
  accounts ||--o{ ai_analysis_runs : "★"
  accounts ||--o{ account_deletion_requests : "★"
```

All PKs `uuid default gen_random_uuid()`. Child tables of a case use `on delete cascade` (photos/questions/items go with the case);
`inspection_cases.property_id` and `portfolio_entries.property_id` have no cascade (shared Property, Q4).

### Ownership and access (code: `modules/account/access.ts` `resolvePrincipal`, `canAccessCase`)
Session → account → `client_portfolios` (one per account) → `portfolio_entries.case_id` → case → evidence/questions/report.
Fallbacks still in code: server token (`CASE_API_TOKEN`, server only) and per-case token (`inspection_cases.access_hash`, K-004/K-012b demo).
No row-level security in Neon; checks are in the API handlers.

### Requested models vs reality

| Model | Document | Reality | Status |
|---|---|---|---|
| Private user | 01 §3; 10 Account | `accounts` (email unique, email_verified_at, lang, status) | prepared, not applied |
| Agency (Organization) | 01 §2/§5a; 03; 10; 09 A20, O11 | none; `client_portfolios.owner_type` check `('account')` only | **GAP** (roadmap, concept not designed — O11) |
| Agency staff (Membership) | 03 `OrganizationMembership [B2B roadmap]` | none | GAP (roadmap) |
| Roles and rights | 01 §2; 03 ACL; 08 B2B | none (owner only) | GAP (roadmap) |
| Private portfolio | 01 §6; 10 Client Portfolio | `client_portfolios` + `portfolio_entries` | prepared, not applied |
| Organization portfolio / AgencyWorkspace | 03 `AgencyWorkspace [B2B roadmap]` | none | GAP (roadmap) |
| Reuse of permitted reports | 01 §6; 03 ReportRightsService; 10 Redistributable Report | none; `inspection_reports` table exists but unused | GAP (roadmap) |
| Consent / legal basis for transfer | 03 `ProcessingActivity, ConsentOrOtherLegalBasis`; 06 §3, §4 Reuse, §6 п.8 | none | GAP (needs 06 §10 owner decisions first) |
| Account email | 01 §3 | `accounts.email` (lower-case, unique) | prepared, not applied |
| Payment / fiscal receipt link | 01 §3; 06 §3, §5, §6 п.5; 09 P12 | none | GAP (roadmap; isolated retention required) |
| Audit / deletion | 03 `AuditEvent, DataDeletionRequest` | `case_events` (case history), `account_deletion_requests` (request only) | partial |

## C. Email OTP

| Part | CheckOpp Core (reference) | YLE K-016 now | Reuse |
|---|---|---|---|
| Provider | Managed Neon Auth (`@neon/auth` ^0.8.2) | own `EmailLinkAuthProvider` | concept reusable |
| Method | 6-digit email OTP; Magic Link rejected by owner (ADR-0002) | single-use link `#signin=<token>` | **K-016 link flow must not be enabled** |
| Code storage | Neon generates, delivers, expires, checks; app stores/logs nothing | own `auth_email_tokens` (hashed link tokens) | drop for OTP (Neon keeps codes) |
| Server | Next.js `createNeonAuth(...).handler()` catch-all `/api/auth/*`; `getSession()` | Vercel Node functions (`api/*.ts`, no Next.js) | **adaptation**: Next helper not usable as is; need the framework-neutral server path of `@neon/auth` (to verify against installed version) |
| Session | Neon Auth cookie; app reads verified session | own `yle_session` HttpOnly cookie + `auth_sessions` | replace by Neon Auth session; keep `resolvePrincipal` port |
| Ownership | owner predicate in every Case query + RLS with transaction-local owner | `canAccessCase` in handlers | keep handlers; RLS optional later |
| Mail delivery | Neon shared SMTP in development; production SMTP not established | none (OFF) | same: shared SMTP for development only; production SMTP = owner decision (processor) |
| Secrets | `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` per environment | `AUTH_ENABLED`, `APP_BASE_URL`, mailer | new env secrets = owner action |

Plan (not started; each step needs MASTER approval):
1. Owner decision O1 recorded: Neon Auth email OTP, no magic link (v0.3 09 §H, Q8). Check: Neon project on AWS, no IP Allow / Private Networking (Neon Auth prerequisites).
2. Enable Neon Auth on the **development** branch only; trusted domain = Preview origin. Email OTP on, magic link off.
3. `AuthProvider` adapter `NeonAuthOtpProvider` behind the existing K-016 port: `request(email)` → send OTP; `complete(email, code)` → Neon session; `resolvePrincipal` reads the verified Neon user id + verified email. No code is stored or logged by the app.
4. Map Neon user → `accounts` (email, lang) → `client_portfolios`; `auth_email_tokens` and own `auth_sessions` not used for OTP (migration change = separate approval).
5. UI: email field → "send code" → 6-digit field (`inputmode=numeric`, `autocomplete=one-time-code`) → resend with cooldown; RU/SR/EN/HE.
6. Two user categories: private user = this flow now. Agency staff = **same OTP identity**, plus Organization/Membership later (roadmap, O11); Neon Auth Organization plugin is Beta (owner/admin/member only, no custom roles) — not to be relied on without a decision.
7. Tests: offline fake of Neon Auth; then live on development: sign-up, sign-in, wrong code, expired code, resend limit, sign-out, two accounts cannot see each other.

## D. Agency access

| Item | Document | Approved | Implemented |
|---|---|---|---|
| Agency login | 04 «Agency Portal — отдельный вход организации»; 09 P06, D06 | separate organization entry, own design, not in consumer navigation | no |
| Organization account | 03; 10 Organization | Organization + Membership + AgencyWorkspace | no |
| Staff access, roles | 01 §2 «сотрудники и роли» | roles, ACL | no |
| Private vs agency materials | 01 §2 «не имеет доступа к частному досье»; 03 «Запрет переносить данные… из-за совпадения адреса» | strict separation | private side only |
| Access to accumulated research | 01 §5 Agency Intelligence Search; 03 AgencyDiscovery | only a separate permitted catalogue | no |
| Buying/using reports | 01 §6; 03 ReportRightsService; 06 §6 п.8 | licensed redacted Redistributable Report, separate agreement | no |
| Consent and PD | 06 §3, §4 Reuse; 09 P18 | legal basis per category; redacted version ≠ consent | no |

Status: B2B is roadmap (01 §5a, 05 S5, 09 E06). O11 asks for a **conceptual** design now; K-016 delivered only `owner_type ('account')`. That is the GAP. No implementation without an approved stage.

## E. Document anonymization (K-017, code facts)

Path: upload (`POST /api/materials`, base64, type by magic bytes, ≤3 MB) → original to private EvidenceStorage `cases/<case>/materials/<id>.<ext>` + metadata (`case_materials`, sha256) → extraction (text as given; PDF text layer by own reader, **no OCR**; images **not analysed**; links **not fetched**) → masking `minimizeForAI` (`mask-v0.1`) → deterministic rules (AI off) or OpenAI provider (off; only masked text of text/PDF sources; daily cap) → overview (stored in `case_events`, contains the **masked** source text) → UI/report.

| Identifier | Handled |
|---|---|
| e-mail | masked |
| phone numbers | masked (numbers that look like area/year/price are kept) |
| IBAN, card numbers | masked |
| long digit runs ≥ 9 (e.g. JMBG 13) | masked |
| URL query strings | removed |
| names (ФИО) | **not masked** |
| addresses | **not masked** (and needed for the property) |
| signatures, stamps, faces | **not handled** (images not analysed; PDF images ignored) |
| document numbers with letters/short | **not masked** |
| EXIF in photos | not stripped (photos stay private, not sent) |

Link masked copy ↔ source: `source_id` + `case_materials.sha256` + storage key. Viewing originals: no endpoint for materials yet (photos only via authorized `/api/evidence`). Deletion: photos — soft delete + storage removal; materials — none; account — request recorded only (K-016). Verdict: pseudonymization of some direct identifiers only; **not** anonymization (06 §4). No external call was made in this review.

## F. Localization

Approved design: one language button in the top bar (code, `aria-label="Language: <name>"`) and a language screen; Serbian script as a segmented control **"Latinica | Ћирилица"** with legend `sr_script` ("Pismo" / "Serbian script" / "Сербский алфавит" / "כתב סרבי"), shown only when SR is chosen (HANDOFF §5, prototype `R.language`).
Now: four code buttons in the header + a "Ћир" toggle. "Ћир" is not in the design and is unclear. Checked in K-018 published runs: SR Lat ↔ Cyr switches and is kept (`uiScript` in localStorage); RU/EN/HE switch; HE `dir=rtl`; message mixing fixed in rework 2.
Proposal within the design system: replace "Ћир" with the design's segmented control "Latinica | Ћирилица" (radio pair, legend «Pismo»), visible only for SR; keep the four language codes (no redesign).

## G. Field report
See `docs/kiroween/KIRO-CREW-FIELD-REPORT.md` (KCF-001 completed with a credit section, KCF-002 added).

## H. Proposed next step
One step: **owner decision O1 + development-only Neon Auth email OTP for private users** (C steps 1–7), behind the K-016 port, with migration K-016 reviewed for OTP (drop link-token use) and applied to development after approval. Agency: conceptual Organization/Membership/Workspace design as a document only (O11), no tables.
