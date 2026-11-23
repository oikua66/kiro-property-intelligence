# O11 concept — identity, accounts, agencies, rights, consents (proposal for the owner)

Status: **PROPOSAL** (agent-written, Kiro Crew coordinator, session `chat-2-1794408326`, 2026-11-20). Design only: no SQL, no
migration, no Auth change, no secret. It follows the approved target model `docs/architecture/uml/v0.3/domain-v0.3.puml`,
`state-v0.3-access-and-reuse.puml`, `sequence-v0.3-search-and-reuse.puml`; it does not change v0.3 rev1. Items marked
**[decision]** need the owner; items marked **[CR]** would extend the approved target and need a change request (v0.3 08).

## 0. Document Conformity Gate

| Task requirement | Document § | Approved decision | Conformity | Action |
|---|---|---|---|---|
| O11 concept now, B2B later | 09 §H O11; 01 §5a; 05 S5; 09 E06 | design conceptually now, implement in Stage 5 | OK | concept only |
| Private user | 01 §2 «Покупатель», §3; 10 Account; UML `Account`, `ClientPortfolio` | Account + private portfolio | OK | §1 |
| Agency, staff, roles | 01 §2 «Агентство»; 03 `Organization`, `OrganizationMembership`, `AgencyWorkspace`; 04 «Agency Portal»; 09 P06, A20, D06 | separate organization cabinet, staff with roles; role names **not defined** | OK / gap in detail | §1, roles = [decision] |
| Personal and organization cabinet | UML `ClientPortfolio.owner : Account or workspace`; 10 Client Portfolio «одного Account (или рабочего пространства)» | portfolio owned by an account or a workspace | OK | §1 |
| Email ↔ account | 01 §3; 10 Account; 09 P12, §131 п.2 | email is the account login and later fiscal channel | OK | §1, §3 |
| Account ↔ research | 03 «session → account/workspace → case → asset/report»; UML `PortfolioEntry`, `AccessGrant` | case reached only through portfolio or grant | OK | §1 |
| Permitted report use | 01 §6; 03 ReportRightsService; 06 §4 Reuse, §6 п.8; UML `RedistributableReport`, `ReportLicense`, state `RedistributableReport` | separate redacted version + recorded rights; existence of other dossiers not disclosed | OK | §1 |
| Consents, PD separation | 06 §3, §4, §5, §10; UML `ProcessingActivity`, `LegalBasis`, `AuditEvent`, `DataDeletionRequest` | legal basis per category; no "consent to everything"; bases **not approved** (06 §10) | OK / open | §1; bases = [decision] (O6) |
| Email OTP, no magic link | owner decision 2026-11-20 (MASTER); 09 O1 | O1 open in v0.3; owner now chooses OTP | OK (closes O1 when recorded) | §3 |
| One verification for both categories | 10 User «покупатель, … сотрудник агентства»; UML `OrganizationMembership "*" -- "1" Account` | staff are Accounts with memberships | OK | §3 |
| Data for payments and fiscal receipts | 01 §3; 06 §3, §5, §6 п.5; 09 P12, O7; 08 «Что НЕ утверждено: финансовая интеграция» | principle only; no entity in target UML | **NO BASIS for entities** | §2: [CR], shown as roadmap placeholder only |
| RLS need | 03 «Авторизация не должна зависеть только от UUID»; tests of two users | server-side checks required; RLS not prescribed | OK (RLS = option) | §2.4 [decision] |
| Document protection plan | 06 §4, §5, §10 (O5, O6, O7) | pseudonymization ≠ anonymization; criteria open | OK | §4 |
| «Ћир» → «Latinica / Ћирилица», legend «Pismo» | HANDOFF §5; prototype `R.language`; i18n `sr_script` | segmented control, SR only | OK | §5 |

No conflict with v0.3 rev1. Two points cannot be decided from the documents: role names/permissions and fiscal entities.

## 1. Concept

### 1.1 Identity
- **One identity per person:** `Account` (email verified by OTP). The same Account is used by a private buyer and by agency staff (10 User). No separate "agency login password".
- **Separate entry, same verification:** the agency cabinet is a separate entry point and design (04, 09 D06), but sign-in is the same email → 6-digit code → session. After sign-in the person chooses a **context**: "my portfolio" or a workspace of an organization they are a member of. Rights come from the context, never from the email alone.
- **Platform operator** (01 §2): an Account with an internal operator role, minimal rights, no free reading of client materials [decision: how granted, audited].

### 1.2 Organization (roadmap entities, concept now)
- `Organization` — the agency as a legal party (name, country, registration number [decision: which fields]).
- `OrganizationMembership` — Account × Organization × role × status (`invited`, `active`, `revoked`).
- `AgencyWorkspace` — the organization's working space; owns an **organization portfolio**.
- Roles [decision; proposal]: `org_admin` (members, licences, billing), `agent` (research requests, licensed reports), `viewer` (read licensed reports). Permissions are a fixed list per role in code; no custom roles at first (Neon Auth Organization is Beta and has only owner/admin/member — it is **not** used as the source of our roles).

### 1.3 Portfolios and research
- `ClientPortfolio` owner = exactly one of: Account (personal) or AgencyWorkspace (organization).
- `PortfolioEntry` puts one Inspection Case into one portfolio. A case belongs to one portfolio only.
- Property identity may be shared (Q4); `PropertyMatch` is internal and never shown to other clients.
- `ResearchRequest` (roadmap): an agency asks for a new inspection; the resulting case lives in the requesting workspace portfolio, not in any private buyer portfolio.
- `AccessGrant` (planned): extra access for a subject (Account or Membership) to a scope (case / evidence / report) with expiry and revoke; `DelegatedAccess` (roadmap) is a grant created by invitation.

### 1.4 Permitted report use (roadmap)
Report (private) → owner asks to share → `RedistributableReport` (redacted copy, no private dossier, no third-party photos/correspondence without rights) → rights review → `ReportLicense` (rights holder, third-party limits, expiry, legal basis) → licensable → withdrawn. Agencies see only licensable redacted copies; without rights the search answers "nothing" and does not disclose existence (sequence-v0.3-search-and-reuse).

### 1.5 Consents and personal data
- `ProcessingActivity` per data category of 06 §3 (account, property, materials, third parties, AI, fiscal, logs) with purpose, processor, `LegalBasis`.
- Required processing for the service ≠ optional consent (06 §3, privacy steering). Consent records only where consent is really the basis (e.g. report redistribution, optional notices) — [decision O6].
- Agency and private data are separated by portfolio ownership; nothing moves between them except a licensed redacted copy.
- `AuditEvent` for access to originals, grants, licences, deletion. `DataDeletionRequest` → states `deleted` / `partially_retained` (fiscal duty, 06 §5).

## 2. Proposed schema (design only)

### 2.1 Existing on Neon development (applied)
`properties`, `property_sources`, `property_events`, `property_snapshots`, `property_conflicts`, `inspection_cases`, `inspection_sessions`, `case_checklist_items`, `inspection_evidence`, `visual_observations`, `seller_questions`, `seller_answers`, `renovation_estimates`, `captured_documents`, `expert_review_packages`, `inspection_reports`, `case_events`.

### 2.2 Prepared in migrations, not applied
`seller_translations` (K-006b); `accounts`, `auth_sessions`, `auth_email_tokens`, `client_portfolios`, `portfolio_entries`, `account_deletion_requests` (K-016); `case_materials`, `ai_analysis_runs` (K-017).
Proposed adjustments before applying K-016 (OTP, no link): add `accounts.auth_user_id` (Neon Auth user id, unique); do not use `auth_email_tokens` (codes live in Neon Auth); `auth_sessions` only if we keep our own session cookie [decision §3]; `client_portfolios.owner_type` widened to `('account','workspace')` with `owner_workspace_id` (nullable, check: exactly one owner) — **only when B2B is approved**.

### 2.3 Proposed new tables (not to be created now)

| Table | Stage | Key fields | FKs / ownership |
|---|---|---|---|
| `organizations` | roadmap (Stage 5) | id, name, country, status, created_at | owned by the platform; managed by `org_admin` |
| `organization_memberships` | roadmap | id, organization_id, account_id, role, status, invited_by, created_at; unique (organization_id, account_id) | → organizations, → accounts |
| `agency_workspaces` | roadmap | id, organization_id, name | → organizations |
| `access_grants` | planned | id, subject_account_id \| subject_membership_id, scope_type, scope_id, rights, expires_at, revoked_at, granted_by | → accounts / memberships; scope → cases / evidence / reports |
| `research_requests` | roadmap | id, workspace_id, property_id, status, case_id | → agency_workspaces, properties, inspection_cases |
| `report_versions` | planned (01 «версии») | id, case_id, number, snapshot_id, sha256, storage keys | → inspection_cases (reuses `inspection_reports` or replaces it [decision]) |
| `redistributable_reports` | roadmap | id, report_version_id, redaction_version, status | → report_versions |
| `report_licenses` | roadmap | id, redistributable_report_id, licensee_organization_id, rights_holder_account_id, legal_basis, third_party_limits, expires_at, status | → redistributable_reports, organizations, accounts |
| `processing_activities` | planned | id, category, purpose, processor, legal_basis | platform record (not per user) |
| `consent_records` | planned | id, account_id, activity_id, given_at, withdrawn_at, text_version | → accounts, processing_activities |
| `audit_events` | planned | id, actor_account_id, action, object_type, object_id, at | → accounts; no document content |
| `orders`, `fiscal_documents` | **[CR]** not in target UML | order: id, account_id \| workspace_id, case_id, status; fiscal: id, order_id, receipt_email, provider_ref, issued_at, retention_class | isolated retention (06 §5, O7); fiscal data never deleted with materials |

### 2.4 Access rule and RLS
Every operation: session → account → context (personal portfolio | workspace via active membership) → portfolio entry or grant → case → evidence/material/report (03). Handlers check this today (`canAccessCase`). **RLS** as a second guard, as in CheckOpp ADR-0002 (restricted role + transaction-local owner): recommended for cases, materials, evidence, reports when organizations arrive [decision]. RLS does not protect against a leaked DB credential (ADR-0002 note).

```mermaid
erDiagram
  accounts ||--o{ organization_memberships : "roadmap"
  organizations ||--o{ organization_memberships : "roadmap"
  organizations ||--o{ agency_workspaces : "roadmap"
  accounts ||--o| client_portfolios : "personal (prepared)"
  agency_workspaces ||--o| client_portfolios : "organization (roadmap)"
  client_portfolios ||--o{ portfolio_entries : "prepared"
  portfolio_entries ||--|| inspection_cases : "existing"
  properties ||--o{ inspection_cases : "existing"
  inspection_cases ||--o{ case_materials : "prepared"
  inspection_cases ||--o{ inspection_evidence : "existing"
  inspection_cases ||--o{ report_versions : "planned"
  report_versions ||--o| redistributable_reports : "roadmap"
  redistributable_reports ||--o{ report_licenses : "roadmap"
  organizations ||--o{ report_licenses : "licensee (roadmap)"
  accounts ||--o{ access_grants : "planned"
  inspection_cases ||--o{ access_grants : "scope (planned)"
  accounts ||--o{ consent_records : "planned"
  accounts ||--o{ account_deletion_requests : "prepared"
  accounts ||--o{ orders : "[CR]"
  orders ||--o| fiscal_documents : "[CR]"
```

## 3. Email OTP plan (CheckOpp Core as reference, not copied)

Flow: email → `POST send code` (Neon Auth email OTP, 6 digits; Neon generates, delivers, expires, checks) → user types code → `POST verify` → Neon session → our server maps Neon user → `accounts` (create on first verify) → context selection (personal / workspace) → rights.
1. Owner records O1 = Neon Auth email OTP, magic link off [decision]. Check Neon prerequisites: project on AWS, no IP Allow / Private Networking.
2. Development branch only: enable Neon Auth, email OTP on, magic link off, trusted domain = Preview origin; shared SMTP for development only (production SMTP = processor decision).
3. Server: `@neon/auth` publishes a `./server` export besides `./next/server` (npm 0.8.2); CheckOpp uses the Next helper. Our API is Vercel Node functions → adapter `NeonAuthOtpProvider` behind the existing K-016 `AuthProvider` port, after checking that `./server` works outside Next.js [to verify]. Session: Neon Auth cookie read on the server [decision: Neon cookie only, or our `auth_sessions` on top].
4. The app never stores or logs codes; only the verified email and Neon user id.
5. UI: email → code field (`inputmode=numeric`, `autocomplete=one-time-code`, 6 digits) → resend with cooldown; errors without account enumeration; RU/SR/EN/HE.
6. After sign-in: private user → personal portfolio. Agency staff (later) → membership list → workspace. Same verification, rights separated by context.
7. K-016 link flow (`EmailLinkAuthProvider`, `#signin=`) stays OFF and is removed in the implementation task.
8. Tests: offline fake; live on development: sign-up, sign-in, wrong/expired code, resend limit, sign-out, two accounts isolated.
Env (owner action, not created now): `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` for Preview.

## 4. Document protection — required changes

| Area | Now (K-017) | Change needed | Basis |
|---|---|---|---|
| Original storage | private S3 `cases/<case>/materials/…`, metadata in `case_materials` (not applied) | apply after approval; reader endpoint with ownership check and short-lived access; audit of each original read | 06 §4 Original Vault; privacy steering |
| Text masking | e-mail, phone, IBAN, card, digit runs ≥ 9, URL query (`mask-v0.1`) | add: personal names (NER or list-free patterns + manual review), document numbers with letters, dates of birth, signatures text; keep property facts (area, year, city); test set of direct/indirect identifiers; safe refusal when unsure | 06 §4 Privacy Processing Layer, Verification; O5 |
| Image anonymization | images stored, not analysed, not sent | before any image goes to AI or a redistributable report: face/plate/document blur, EXIF strip, manual check; until then images stay private-only | 06 §4; O5 |
| PDF | text layer only, images inside PDF ignored | scanned PDF = "not analysed" (as now); OCR only with the same masking + review | O3, O5 |
| AI transfer | only masked text of text/PDF; AI off; daily cap; `ai_analysis_runs` without content | DPA + region check before enabling; per-field allow-list; record `sent` per material | 06 §4 Third-party AI, §10; O4, O6 |
| Masked copy ↔ source | `source_id`, sha256, storage key; masked text inside overview (`case_events`) | keep; add masking version per material row | 06 §4 Storage and logs |
| Deletion | photos: soft delete + storage removal; materials: none; account: request only | delete material (original + derived overview parts), case deletion, account deletion procedure with `partially_retained` for fiscal; retention periods only after O6/O7 | 06 §5; state-v0.3 Account |
| Claims | — | never call the result "anonymized"; say "identifiers masked" | 06 §4 |

## 5. Localization
Replace the header "Ћир" button with the design control: segmented radio pair **"Latinica | Ћирилица"** with legend **"Pismo"** (`sr_script`: RU «Сербский алфавит», EN «Serbian script», HE «כתב סרבי»), visible only when SR is selected; keep the stored `uiScript`. Placement inside the existing header/language area, no redesign (HANDOFF §5; prototype `R.language`).

## 6. Decisions for the owner
1. O1: Neon Auth email OTP, magic link off; Neon cookie only or own session on top.
2. Role names and permissions for agency staff (§1.2 proposal).
3. Organization fields (legal data) and who may create an organization.
4. RLS as second guard (yes / later).
5. `report_versions`: reuse `inspection_reports` or new table.
6. [CR] Orders and fiscal documents as target entities (not in v0.3 UML).
7. O5: test criteria for masking; whether names masking is required before AI is enabled.
8. O6/O7: legal bases, processors, retention classes (no periods invented here).
9. Order of work after approval (proposal): (a) O1 + OTP for private users on development, with K-016 migration adjusted; (b) «Pismo» control; (c) material reader/deletion; (d) masking extension; B2B tables only in Stage 5.
