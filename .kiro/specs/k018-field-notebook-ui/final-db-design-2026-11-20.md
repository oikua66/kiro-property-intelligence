# Your Little Engineer — proposed database design (O11, OTP, privacy, reports)

Status: **DESIGN REVIEW — AWAITING OWNER APPROVAL.** Agent-written (Kiro Crew coordinator, session `chat-2-1794408326`,
2026-11-20). Design only: no SQL change, no migration, no Neon Auth, no secret, no deploy. Base SHA `0b61137`.
Real state of Neon development from the read-only catalog query of 2026-11-20 (`scripts/neon-schema-report.ts`).

Legend: **E** exists in Neon development · **P** prepared migration, not applied · **N** needed now (current scope S2) · **R** roadmap (01 §5a, 05 S5) · **D** needs a separate owner decision.
Retention: no period is approved for any table (06 §5, §10; O6, O7). "Retention" below names only the rule that already exists.

---

## A. Document Conformity Gate

| Requirement | Governing document and § | Decision taken | Task conformity |
|---|---|---|---|
| Final ER design before any DB change | 03 «Не навязывать концептуальные таблицы в Neon без reconciliation и отдельного разрешения миграции»; 09 §I «Не выполнять миграции схемы аккаунтов/организаций» | design and reconciliation now, migrations later with approval | OK |
| Private users | 01 §2, §3; 10 Account, Client Portfolio; UML v0.3 `Account`, `ClientPortfolio` | Account + private portfolio | OK |
| Agencies, staff, roles | 01 §2 «Агентство (B2B roadmap)»; 03 `Organization 1--* OrganizationMembership`, `AgencyWorkspace`; 09 P06, A20, O11; UML `OrganizationMembership.role` | roadmap; concept now (O11); role names not in docs | OK (roles = proposal, D1) |
| Personal and organization portfolios | UML `ClientPortfolio.owner : Account or workspace`; 10 Client Portfolio | one owner: account or workspace | OK |
| Portfolios per account | 03 `Account 1--* Portfolio`; UML `Account "1" -- "*" ClientPortfolio` vs K-016 `unique(owner_account_id)` | approved target allows many; K-016 allows one | **ambiguity** — design keeps one personal portfolio, many through workspaces; owner decides (D9) |
| Properties and research | 03 «Сущности и права»; 01 §6; Q4 | shared Property identity, private case | OK |
| Uploaded materials | contracts steering `MaterialIngestion` (documents separate from photo evidence); UML `SourceMaterial`; K-017 | separate material contract | OK |
| Anonymized working copies | 06 §4 Original Vault, Privacy Processing Layer, Storage and logs; O5 | originals private; masked copy for processing; no "full anonymization" claim | OK |
| Analysis results and reports | 01 §4 п.8–10 «версии»; 10 Report; UML `Report <<partial>>`, `AIAnalysis` | versions planned; `inspection_reports` unused | OK |
| Report transfer and reuse | 01 §6; 03 ReportRightsService; 06 §4 Reuse, §6 п.8; UML `RedistributableReport`, `ReportLicense`, state machine | roadmap; separate permission; view ≠ redistribution | OK |
| Future payments, fiscal receipts | 01 §3; 06 §3, §5, §6 п.5; 09 P12, O7; 08 «Что НЕ утверждено: финансовая интеграция» | principle only | OK only as relations; **no tables** (task agrees) |
| Email → 6-digit OTP → session → Account, no magic link | owner decision (MASTER 2026-11-20); 09 §H O1 | O1 closed by the owner's decision in MASTER tasks; not yet in `APPROVAL.md` | OK — recording O1 in `APPROVAL.md` is the owner's act (D0) |
| Neon Auth as in CheckOpp Core | CheckOpp ADR-0002 (reference, other project); 09 O1 «после проверки возможностей Neon» | Neon Auth managed OTP | OK |
| One person, several organizations, one account | 10 User «покупатель … сотрудник агентства»; UML `OrganizationMembership "*" -- "1" Account` | Account × many memberships | OK |
| Email kept for fiscal documents | 01 §3; 09 P12; 06 §3 (minimal account data) | `accounts.email` | OK |
| RLS design, not applied | 03 «Авторизация не должна зависеть только от знания UUID»; 05 «A не читает кейсы B» | server checks required; RLS not prescribed | OK (design only) |
| Privacy path, no external AI in this task | 06 §4; privacy and safety steering | — | OK (no external call made) |
| «Pismo: Latinica \| Ћирилица», SR only | HANDOFF §5; prototype `R.language`; i18n `sr_script` | design control | OK (planned for the next K-018 step) |
| Kiroween log | development-pipeline steering (KCF) | — | OK |

Result: **no conflict.** One ambiguity (portfolios per account, D9). Open items are listed in H; none blocks the design itself.

Re-check of the result against the same rows (end of work): every table in B is either E/P (real migrations), N (needed for 01 §3–§4 / 06 §4 now), R (01 §5a roadmap, not to be built) or D (needs a decision); payments have no SQL; no role is presented as approved; no RLS or migration applied; no external AI call; v0.3 files unchanged (`npm run test:docs` passes on hashes).

---

## B. ER design

### B.1 Diagram (status in brackets)

```mermaid
erDiagram
  ACCOUNTS ||--o| CLIENT_PORTFOLIOS : "personal [P→N]"
  ACCOUNTS ||--o{ ORGANIZATION_MEMBERSHIPS : "[R]"
  ORGANIZATIONS ||--o{ ORGANIZATION_MEMBERSHIPS : "[R]"
  ORGANIZATIONS ||--o{ AGENCY_WORKSPACES : "[R]"
  AGENCY_WORKSPACES ||--o| CLIENT_PORTFOLIOS : "organization [R]"
  CLIENT_PORTFOLIOS ||--o{ PORTFOLIO_ENTRIES : "[P]"
  PORTFOLIO_ENTRIES ||--|| INSPECTION_CASES : "one owner per case"
  PROPERTIES ||--o{ INSPECTION_CASES : "[E]"
  PROPERTIES ||--o{ PROPERTY_SOURCES : "[E]"
  INSPECTION_CASES ||--o{ INSPECTION_SESSIONS : "[E]"
  INSPECTION_SESSIONS ||--o{ CASE_CHECKLIST_ITEMS : "[E]"
  INSPECTION_CASES ||--o{ INSPECTION_EVIDENCE : "photos [E]"
  INSPECTION_CASES ||--o{ CASE_MATERIALS : "documents [P]"
  CASE_MATERIALS ||--o{ MATERIAL_DERIVATIVES : "masked copies [N]"
  INSPECTION_CASES ||--o{ AI_ANALYSIS_RUNS : "[P]"
  INSPECTION_CASES ||--o{ SELLER_QUESTIONS : "[E]"
  SELLER_QUESTIONS ||--o{ SELLER_ANSWERS : "[E]"
  SELLER_QUESTIONS ||--o{ SELLER_TRANSLATIONS : "[P]"
  INSPECTION_CASES ||--o{ CASE_EVENTS : "history [E]"
  INSPECTION_CASES ||--o{ INSPECTION_REPORTS : "versions [E→N]"
  INSPECTION_REPORTS ||--o| REDISTRIBUTABLE_REPORTS : "redacted copy [R]"
  REDISTRIBUTABLE_REPORTS ||--o{ REPORT_LICENSES : "[R]"
  ORGANIZATIONS ||--o{ REPORT_LICENSES : "licensee [R]"
  REPORT_LICENSES ||--o{ AUDIT_EVENTS : "access log [N]"
  ACCOUNTS ||--o{ ACCESS_GRANTS : "[planned]"
  INSPECTION_CASES ||--o{ ACCESS_GRANTS : "scope [planned]"
  ACCOUNTS ||--o{ CONSENT_RECORDS : "[D]"
  PROCESSING_ACTIVITIES ||--o{ CONSENT_RECORDS : "[D]"
  ACCOUNTS ||--o{ ACCOUNT_DELETION_REQUESTS : "[P]"
  ACCOUNTS ||..o{ ORDERS : "future, no SQL [D]"
  ORDERS ||..o| FISCAL_DOCUMENTS : "future, no SQL [D]"
```

Neon Auth keeps its own `neon_auth` schema (users, sessions, verification codes) — managed by Neon, not part of our migrations.

### B.2 Tables

Common to every table: `id uuid primary key default gen_random_uuid()`, `created_at timestamptz not null default now()` unless stated.

#### Identity and portfolios

| Table | Status | Purpose | Fields (type) | FKs | Unique / indexes | Owner | Access |
|---|---|---|---|---|---|---|---|
| `accounts` | P → **N (revised)** | one person's account | `email text not null` (lower-case, verified), `auth_user_id text not null` (Neon Auth user id), `email_verified_at timestamptz`, `lang text check in ('ru','sr','en','he')`, `status text check in ('active','disabled','deletion_requested')` | — (no FK into `neon_auth`: managed schema) | unique(email), unique(auth_user_id) | the person | own row only; email read by server code only (fiscal, notices) |
| `client_portfolios` | P → **N (revised)** | private set of cases of one owner | `owner_type text check in ('account','workspace')`, `owner_account_id uuid null`, `owner_workspace_id uuid null` | → accounts on delete cascade; → agency_workspaces on delete restrict (R) | check exactly one owner; unique(owner_account_id), unique(owner_workspace_id) | account or workspace | see C/E |
| `portfolio_entries` | P | puts a case into one portfolio | `portfolio_id uuid not null`, `case_id uuid not null`, `property_id uuid not null`, `created_by_account_id uuid null` | → client_portfolios cascade; → inspection_cases cascade; → properties; → accounts on delete set null | unique(case_id); idx(portfolio_id, created_at) | portfolio owner | owner context only |
| `account_deletion_requests` | P | recorded deletion request | `account_id`, `status text check in ('requested','in_review','done','partially_retained')`, `requested_at`, `closed_at` | → accounts cascade | idx(account_id) | the person | person + operator |
| `auth_sessions` | P → **exclude** | own session store | — | — | — | — | duplicates Neon Auth sessions (D.2) |
| `auth_email_tokens` | P → **exclude** | magic-link tokens | — | — | — | — | magic links forbidden; codes live in Neon Auth |

#### Organizations (roadmap — design only)

| Table | Status | Purpose | Fields | FKs | Unique / indexes | Owner | Access |
|---|---|---|---|---|---|---|---|
| `organizations` | R | agency or company | `display_name text not null`, `legal_name text null`, `country text null`, `registration_number text null`, `tax_id text null`, `address text null`, `status text check in ('pending','active','suspended','closed')`, `created_by_account_id uuid null` | → accounts set null | idx(status) | organization | members read; `org_admin` edits; legal fields optional until verified (D3) |
| `organization_memberships` | R | Account in an Organization | `organization_id uuid not null`, `account_id uuid not null`, `role text check in ('org_admin','agent','viewer')`, `status text check in ('invited','active','removed')`, `invited_by_account_id uuid null`, `removed_at timestamptz null` | → organizations cascade; → accounts **restrict** (keep history); → accounts set null (invited_by) | unique(organization_id, account_id); idx(account_id) | organization | `org_admin` manages; member reads own |
| `agency_workspaces` | R | working space of an organization; owns the organization portfolio | `organization_id uuid not null`, `name text not null`, `status text` | → organizations cascade | idx(organization_id) | organization | active members |
| `research_requests` | R | agency asks for a new inspection | `workspace_id`, `property_id`, `case_id null`, `status text`, `requested_by_account_id null` | → agency_workspaces cascade; → properties; → inspection_cases set null; → accounts set null | idx(workspace_id) | workspace | members by role |

Removing a staff member = `status='removed'`; cases stay in the workspace portfolio (owner is the workspace, not the person; `created_by_account_id` only records who did it).

#### Property and inspection (existing)

| Table | Status | Purpose | Key fields | FKs | Owner | Access |
|---|---|---|---|---|---|---|
| `properties` | E | property identity, M0 v0.1 record (frozen contract) | `schema_version`, `current_record jsonb` | — | platform (no client data, Q4) | server only; never listed to other clients |
| `property_sources`, `property_events`, `property_snapshots`, `property_conflicts` | E | M3 provenance | — | → properties cascade | platform | server only |
| `inspection_cases` | E | private case | `property_id`, `status`, `lang`, `profile jsonb`, `version`, `access_hash` (legacy case token) | → properties | portfolio owner | context check (C); `access_hash` path to be retired (H, D7) |
| `inspection_sessions`, `case_checklist_items`, `inspection_evidence`, `seller_questions`, `seller_answers`, `case_events` | E | visit, checklist, photos, questions, history | as in `domain.puml` | → inspection_cases cascade | case owner | same as the case |
| `visual_observations`, `renovation_estimates`, `captured_documents`, `expert_review_packages` | E (unused) | schema only, no code | — | → inspection_cases cascade | case owner | not used; keep (09: nothing removed without owner) |
| `seller_translations` | P | translations | `source_lang`, `target_lang` (now incl. 'he') | → seller_questions cascade | case owner | same as the case |

#### Materials, derived copies, analysis

| Table | Status | Purpose | Fields | FKs | Unique / indexes | Owner | Access |
|---|---|---|---|---|---|---|---|
| `case_materials` | P | original document metadata (original only in S3) | as K-017 + `source_class text not null check in ('public','private','mixed')` (F.4), `masking_version text null`, `pd_status text check in ('not_scanned','clear','findings','blocked')`, `deleted_at timestamptz null` | → inspection_cases cascade | unique(case_id, source_id); idx(case_id, created_at) | case owner | case context; originals only via server, short-lived access |
| `material_derivatives` | **N** | protected working copies | `material_id uuid not null`, `kind text check in ('extracted_text','masked_text','redacted_image','ocr_text')`, `storage_key text`, `sha256 text`, `masking_version text not null`, `detectors jsonb` (names, counts, no values), `ai_allowed boolean not null default false`, `reviewed_by_account_id uuid null`, `reviewed_at timestamptz null` | → case_materials cascade; → accounts set null | unique(material_id, kind, masking_version) | case owner | case context; only rows with `ai_allowed` may go to an external AI |
| `ai_analysis_runs` | P | AI cost cap and audit, no content | as K-017 + `derivative_ids uuid[]` | → accounts set null; → inspection_cases set null | idx(created_at) | platform | operator; no prompt/answer stored |

Today the masked source text is also inside the stored overview (`case_events`, payload). Proposal: keep only references to `material_derivatives` there in a later version (D6).

#### Reports and reuse

| Table | Status | Purpose | Fields | FKs | Unique / indexes | Owner | Access |
|---|---|---|---|---|---|---|---|
| `inspection_reports` | E (unused) → **N (extend)** | report versions | existing: `case_id`, `snapshot_id`, `html_storage_key`, `pdf_storage_key`, `disclaimer_version`, `generated_at`; add: `version_number int not null`, `lang text`, `report_snapshot_sha256 text not null`, `schema_version text`, `created_by_account_id uuid null`, `change_note text null`, `status text check in ('draft','final','withdrawn')` | → inspection_cases cascade; → property_snapshots; → accounts set null | unique(case_id, version_number) | case owner | case context; view only |
| `redistributable_reports` | R | redacted copy for sharing | `report_id uuid not null`, `redaction_version text`, `storage_key text`, `sha256 text`, `status text check in ('private_only','redaction_draft','rights_review','licensable','withdrawn')` (state-v0.3), `approved_by_account_id` | → inspection_reports restrict | unique(report_id, redaction_version) | case owner | owner; reviewers |
| `report_licenses` | R | right given to a recipient | `redistributable_report_id`, `licensee_organization_id`, `granted_by_account_id`, `permitted_use text check in ('view','internal_use','redistribute')`, `legal_basis text`, `third_party_limits text`, `valid_from`, `expires_at`, `revoked_at`, `status` | → redistributable_reports restrict; → organizations restrict; → accounts restrict | idx(licensee_organization_id, status) | rights holder | licensee members by role; owner |
| `audit_events` | **N** (minimal) | who accessed or shared what | `actor_account_id null`, `actor_context text`, `action text`, `object_type text`, `object_id uuid`, `at timestamptz` | → accounts set null | idx(object_type, object_id, at) | platform | operator; owner sees own objects; no document content |

#### Rights, consents (planned / decision)

| Table | Status | Purpose | Fields | FKs | Notes |
|---|---|---|---|---|---|
| `access_grants` | planned (not needed for private-only S2) | extra access to one scope | `subject_account_id null`, `subject_membership_id null`, `scope_type text check in ('case','material','evidence','report')`, `scope_id uuid`, `rights text[]`, `expires_at`, `revoked_at`, `granted_by_account_id` | → accounts / memberships cascade | check exactly one subject; idx(scope_type, scope_id) |
| `processing_activities` | D | register of processing per category (06 §3) | `category`, `purpose`, `processor`, `legal_basis` | — | content needs O6 (legal bases) |
| `consent_records` | D | only where consent is the basis | `account_id`, `activity_id`, `text_version`, `given_at`, `withdrawn_at` | → accounts cascade; → processing_activities | no "consent to everything" |

### B.3 Future payments and fiscal receipts (no SQL)

```
accounts.email ──(receipt address, server-only read)──> ORDER (future) ──> FISCAL_DOCUMENT (future)
ORDER: buyer = account or workspace; subject = service for one case
FISCAL_DOCUMENT: separate retention class (legal duty), never in the cascade of case or material deletion
```
The financial model (prices, provider, refunds, fiscal API) needs a separate approval (08 «Что НЕ утверждено»; 06 §6 п.5; O7). When designed: case deletion must not delete orders/fiscal records (FK `on delete set null` towards the case, not cascade).

---

## C. Migration map

| # | Migration | Content | State | Depends on |
|---|---|---|---|---|
| 1 | `20261111000000` | properties + M3 | **E** | — |
| 2 | `20261111010000` | inspection core (12 tables) | **E** | 1 |
| 3 | `…020000`, `…030000`, `…040000` | guided inspection, photos, questions | **E** | 2 |
| 4 | `20261120000000` | language CHECK + 'he' | **E** (4 tables) | 2 |
| 5 | `20261111050000` | seller_translations | **P** | 3 |
| 6 | `20261119000000` (K-016) | accounts, portfolios… | **P → revise before applying**: drop `auth_sessions`, `auth_email_tokens`; add `accounts.auth_user_id`, `deletion_requested` status; `client_portfolios` owner check for account (workspace later) | 2 |
| 7 | `20261119010000` (K-017) | case_materials, ai_analysis_runs | **P → revise**: `masking_version`, `pd_status`, `deleted_at` | 6 |
| 8 | new | material_derivatives | **N** (proposed) | 7 |
| 9 | new | inspection_reports versioning columns | **N** (proposed, additive) | 2 |
| 10 | new | audit_events (minimal) | **N** (proposed) | 6 |
| 11 | new | RLS roles and policies | **D** (after 6–10) | 6–10 |
| 12 | new | access_grants | planned | 6 |
| 13 | new | organizations, memberships, workspaces; widen client_portfolios to workspace | **R** | 6 |
| 14 | new | research_requests, redistributable_reports, report_licenses | **R** | 9, 13 |
| 15 | new | processing_activities, consent_records | **D** (O6) | 6 |
| — | none | orders, fiscal documents | **D** (no SQL now) | 6 |

Migrations 6 and 7 are not applied anywhere, so they can be revised in place (no data). Each application needs a separate approval.

---

## D. Identity and OTP

### D.1 Flow
```
email ─> POST /api/auth/* (Neon Auth email OTP: generate, send, expire, check)
      ─> user types 6 digits ─> Neon Auth session (Neon cookie)
      ─> server: verified Neon user (id, email) ─> accounts (upsert by auth_user_id; email copy)
      ─> context: personal portfolio | workspace of an active membership ─> rights
```
- Our code never sees or stores the code; no code in logs (only Neon handles it).
- Same flow for private users and staff; rights only after sign-in, from context + membership role.
- One person = one `accounts` row = one personal portfolio + 0..n memberships.

### D.2 K-016 compatibility

| K-016 part | With Neon Auth | Proposal |
|---|---|---|
| `AuthProvider` port, `resolvePrincipal`, `canAccessCase` | kept | new `NeonAuthOtpProvider` behind the port |
| `EmailLinkAuthProvider`, `#signin=` page code | magic link — forbidden | remove |
| `auth_email_tokens` | codes are in Neon Auth | **exclude from migration** |
| `auth_sessions` + `yle_session` cookie | Neon Auth has sessions and cookie | **exclude**; read the Neon session on the server. Keep own sessions only if Neon session reading outside Next.js is not possible (to verify, D2) |
| rate limits per client/e-mail | Neon Auth has its own limits (to verify) | keep a server-side cooldown on send |
| `accounts.email` | Neon user has email | keep a copy (FK target, fiscal, notices); refresh at every sign-in |

Technical check before implementation: `@neon/auth` 0.8.2 publishes `./server` and `./next/server`; CheckOpp uses the Next helper; our API is Vercel Node functions (`api/*.ts`) → a catch-all `api/auth/[...path].ts` and the non-Next server helper must be verified on the development branch.

---

## E. Agency model (roadmap; concept)

- **Account ↔ Organization** only through `organization_memberships` (many-to-many, unique per pair).
- **Many staff** per organization; **one person in many** organizations; no extra accounts.
- **Separation:** a case is in exactly one portfolio; a personal portfolio belongs to an account, an organization portfolio to a workspace. No FK path from an organization to a personal portfolio. Agencies reach other clients' work only through `report_licenses` on `redistributable_reports`.
- **Staff removal** sets membership `removed`; cases remain with the workspace.

Proposed role permissions (D1):

| Action | org_admin | agent | viewer |
|---|---|---|---|
| manage members, organization data | ✓ | — | — |
| create research request / case in workspace | ✓ | ✓ | — |
| edit observations, materials of workspace cases | ✓ | ✓ | — |
| read workspace cases and reports | ✓ | ✓ | ✓ |
| read licensed redacted reports | ✓ | ✓ | ✓ |
| accept a licence / start sharing workspace reports | ✓ | — | — |
| delete workspace cases | ✓ | — | — |

---

## F. Access protection and privacy

### F.1 Access chain
`Session (Neon Auth) → Account → context (personal | workspace via active membership) → Portfolio entry or Access grant → Case → Materials / Evidence / Reports`

| Data | Creates | Reads | Changes | Deletes | May allow transfer |
|---|---|---|---|---|---|
| Account | the person (first OTP) | the person; server for email | the person (lang) | deletion procedure | — |
| Personal case, materials, photos, reports | the person | the person; grantees | the person | the person | the person |
| Workspace case, materials, reports | org_admin, agent | org_admin, agent, viewer | org_admin, agent | org_admin | org_admin |
| Property identity | server | server only | server | not deleted with a case (Q4) | — |
| Redistributable report | owner of the source report | owner, reviewers | owner | owner (withdraw) | owner |
| Licence | owner grants | owner, licensee members | owner (revoke) | — (kept for audit) | — |
| Audit events | server | operator; owner for own objects | nobody | by retention rule (O6) | — |
| Platform operator | — | metadata only, no free reading of materials (01 §2) | — | — | — |

### F.2 Threats and RLS (design, not applied)

| Threat | Today | With design |
|---|---|---|
| guessing / knowing a case UUID | `canAccessCase` | + RLS |
| a query without the owner predicate (developer mistake) | not covered | **RLS** (policies on cases and all case children) |
| legacy case token (`access_hash`) or demo path reaching a portfolio case | blocked for portfolio cases | retire for new cases (D7) |
| server token `CASE_API_TOKEN` | full access | separate DB role with `BYPASSRLS`, server-only, audited |
| leaked DB credential | not covered | RLS does not help (CheckOpp ADR-0002 note): secret handling, least privilege |
| agency reading private dossiers | no path | no FK path + RLS + licence check |
| SQL injection | parameterized queries | same |

RLS sketch: app role without `BYPASSRLS`; per request `set local app.account_id`, `set local app.workspace_ids` (from active memberships). Policy on `inspection_cases`: visible if a `portfolio_entries` row links it to a portfolio owned by `app.account_id` or by a workspace in `app.workspace_ids`, or an active `access_grants` row exists. Child tables (`case_materials`, `material_derivatives`, `inspection_evidence`, `inspection_reports`, questions, sessions, items, events) use `exists (select 1 from inspection_cases …)`. Write policies additionally check the membership role.

### F.3 Document path

```
upload ─> ORIGINAL (S3 cases/<case>/materials/<id>.<ext>, private; metadata case_materials)
       ─> extraction (text; PDF text layer; scanned page → OCR only locally, D5)
       ─> PD detection (local, no external service)
       ─> PROTECTED COPY (S3 cases/<case>/derived/<material>/<kind>-<maskver>.<ext>; metadata material_derivatives)
       ─> gate: ai_allowed = true only if every detector ran and nothing is unresolved
       ─> AI (only ai_allowed copies; DPA/region first, O4/O6) ─> result (overview / report)
```

| Personal data | Detection now | Proposed |
|---|---|---|
| e-mail, phone, IBAN, card, digit runs ≥ 9, URL query | regex `mask-v0.1` | keep |
| full names | none | local name detection + manual review (D4) |
| addresses | none | keep property address only where needed; mask other addresses (owner's, seller's private) |
| dates of birth | none | date patterns near birth words (RU/SR/EN/HE) |
| document numbers with letters | none | patterns for passport/ID/cadastre formats |
| faces, signatures, stamps on images | none (images not analysed, not sent) | local detection + blur in `redacted_image`; until then images never go to AI |
| EXIF / PDF metadata | not stripped | strip in derived copy; original unchanged in the vault |
| scanned PDF | "not analysed" | OCR locally + same masking (D5); else stays not analysed |
| low confidence | — | `pd_status='blocked'`, `ai_allowed=false`, user sees "not sent to AI" |

### F.4 Source classes (owner clarification 2026-11-20)
Owner: mandatory anonymization of **private documents** does not extend automatically to listings and other **open sources**;
address and property characteristics stay research data; a public source does not lift PD rules where PD is present.
Basis: 06 §3 «Адрес/параметры недвижимости, источники — привязка и инженерный анализ»; 06 §4 «сохранить контекст свойства (регион, тип отопления, год, площадь), но проверить риск косвенной идентификации, включая точный адрес»; 06 §4 «убрать/маскировать сведения о людях, не необходимые для анализа». No conflict.

| Class | Typical materials (K-017 kind/role) | Stored as research data | Before external AI |
|---|---|---|---|
| `public` | listing text, listing link, structured listing fields (`listing`, `url`) | all property facts: address, area, rooms, floor, year, heating, price, agency name | PD scan still runs; property facts never masked; private persons' identifiers found in the text (e.g. a private seller's phone/e-mail/name) masked; business contact of an agency kept [D10] |
| `private` | user's own documents, photos, correspondence | original in vault; facts extracted | full protection (F.3); `ai_allowed` only after all detectors, low confidence → not sent |
| `mixed` | official register/cadastre extract, seller message, documents with property facts + owners' PD (`official`, `seller`) | property facts (address, area, registered status) kept | full protection for persons (owner names, JMBG, birth dates, document numbers); property facts kept; unresolved finding → review, not sent |

Model change (proposal): `case_materials.source_class text not null check in ('public','private','mixed')` set by the server from kind/role (user may raise it, never lower it); masking rules in `material_derivatives` per class (`masking_version` records the class rule set). Property facts go to `properties`/case profile as today and are not overwritten by masking. Address precision sent to AI (exact vs street/area) = [D11] (06 §4 indirect identification check).
Current code note: `mask-v0.1` masks all sources the same way (contacts, long numbers); property facts are already protected from phone masking (`looksLikeFact`). The class split changes only what is masked and when, not which facts are kept.

Deletion: material → original + derivatives + storage objects, overview marked stale; case → cascade; personal account → personal portfolio cases; workspace cases stay; fiscal records isolated. Periods only after O6/O7. Wording: "identifiers masked", never "anonymized" (06 §4).

---

## G. Reports and licensing

- Versioning **without** a new `report_versions` table: extend the existing, unused `inspection_reports` (version number, snapshot hash, lang, status, change note; unique(case_id, version_number)). Feasible because the table already links case, snapshot and stored HTML/PDF.
- Chain: `inspection_reports` (private version) → `redistributable_reports` (redacted copy, state-v0.3 states) → `report_licenses` (recipient organization, `permitted_use`, legal basis, limits, expiry) → `audit_events` (who opened, when).
- **View ≠ redistribution:** `permitted_use` = `view` | `internal_use` | `redistribute`; redistribution needs its own licence row.
- Legal basis / consent of the rights holder recorded on the licence (and `consent_records` where consent is the basis, O6).
- Agency without a licence: query answers nothing; existence not disclosed (sequence-v0.3-search-and-reuse).

---

## H. Open decisions (owner)

| # | Decision | Needed for |
|---|---|---|
| D0 | Record O1 = Neon Auth email OTP, magic link off, in `APPROVAL.md` (owner only) | migration 6, OTP |
| D1 | Roles `org_admin` / `agent` / `viewer` and the permission table (E) | roadmap B2B |
| D2 | Own session store only if Neon session cannot be read outside Next.js (after check) | migration 6 |
| D3 | Organization legal fields and verification | roadmap B2B |
| D4 | PD detection method for names and images (local library, manual review) | migration 8, AI enable |
| D5 | Local OCR for scanned PDFs: yes / later | migration 8 |
| D6 | Overview stores references, not masked text | K-017 follow-up |
| D7 | Retire case tokens (`access_hash`) and K-012b path for new cases | RLS |
| D8 | RLS now (with 6–10) or later | migration 11 |
| D9 | One personal portfolio per account (K-016) or several (03 `Account 1--* Portfolio`) | migration 6 |
| D10 | Class of register extracts and seller messages (`mixed` proposed); agency business contacts in listings kept | migration 7, masking rules |
| D11 | Address precision sent to external AI (exact / street / area) | AI enable (O4) |
| — | O6/O7 legal bases, processors, retention; financial model | 15, payments |

## I. Proposed execution plan (after approval)

1. Owner records D0; K-018 UI fix «Pismo: Latinica | Ћирилица» (SR only), checked on Preview.
2. Revise migrations 6 and 7 (no auth tokens/sessions, `auth_user_id`, material PD fields); offline tests (pg-mem/PGlite).
3. Neon Auth OTP on the development branch; `NeonAuthOtpProvider`; remove magic-link code; live checks of two accounts.
4. Apply 5, 6, 7 on development (approval); Preview sign-in and own materials end to end.
5. Migrations 8–10 (derived copies, report versions, audit) + RLS 11 if D8 = now.
6. Masking extension (D4, D5) before any external AI (O4).
7. B2B (13–14), consents (15), payments — Stage 5 / separate approvals.

## Later change — v0.3 rev2 (owner decisions R5, R6, R8, 2026-11-21); the text above is kept as history
- **D10** (source classes public / private / mixed and per-class masking): the classes stay as stored metadata (`source_class`), but per-class masking is **not** a mandatory mechanism any more. `ai_allowed` no longer blocks photos, scans or documents by kind; a material goes to the AI when the operation needs it (v0.3 rev2 06 §4). The user's mark «private material» stays as the user's choice.
- **D11** (exact address to the AI only when needed): stays; it is minimization in proportion to the purpose (06 §4).
- New (R5): one confirmation record per material upload / research — fact, date, terms version — in the database (06 §4a). The contract (versioned, e.g. `MaterialIngestion` v0.1 or an `account_confirmations` table) and its migration are declared in the task that builds it (steering contracts).
- `MATERIALS_MODE=fictional_only` (code `971527b`) is a temporary measure until O6/O7 are closed (06 §9); it is replaced by the confirmation flow, not kept as a product mode (R8).
