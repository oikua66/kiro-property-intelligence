# K-018 Design — Field Notebook v0.1 in the existing app

## MANDATORY — DOCUMENT CONFORMITY GATE
Read: `docs/architecture/README.md`; `docs/architecture/v0.3/` README, 01–10, `APPROVAL.md`; `docs/architecture/DEVELOPMENT_PIPELINE.md`; `.kiro/steering/*`; `docs/architecture/uml/` and `uml/v0.3/`; specs K-015, K-016, K-017; design package `docs/design/claude-v0.1/design/` (README, `docs/HANDOFF.md`, `docs/ASSETS-LICENSE.md`, `docs/MICROCOPY.md`, `tokens/tokens.json`, `prototype/index.html`, `prototype/character.js`, `screens/`); Just2Digi infrastructure method (reference only). Base SHA `2867ccc`.

| Requirement | Document | Existing implementation | Change | Result |
|---|---|---|---|---|
| Use the approved Field Notebook direction | v0.3 04 «Визуальное направление»; D01 | K-004…K-017 page with its own look | tokens, typography, components, character from the package applied to the existing page | OK |
| Keep the original design materials | K-018 §2; ASSETS-LICENSE | `docs/design/` untracked | untouched; only derived CSS, character code and font subset copied into the app | OK |
| Real data only | K-018 §3; HANDOFF §5 | all views use `/api/*` | no fixtures of the prototype are used | OK |
| No apartment/house choice; no fake AI | v0.3 01 §8a, C-03; K-017 | materials view, analysis card | unchanged behaviour, new look | OK |
| Mobile: tabs, ≥44/52 px targets, no horizontal scroll | HANDOFF §1, §2, §8 | single column, one back button | bottom tab bar Overview · Look at · Questions · Report · Properties; 52 px primary; tiles 2×2 | OK |
| Evidence kinds distinguishable without colour | HANDOFF §3 | coloured tags | shape + word marks (`data-k`) | OK |
| Character as guide, 6 poses | HANDOFF §4; ASSETS-LICENSE (original work) | small logo | character next to every bubble, pose per screen | OK |
| Fonts self-hosted, OFL | ASSETS-LICENSE | system fonts | `public/fonts/` subset (Latin, Latin Ext., Cyrillic) + OFL texts; CSP `font-src 'self'` | OK |
| RU/SR/EN kept; HE not built | v0.3 04; K-018 §4 | RU/SR/EN | unchanged; Hebrew stated as not built | OK |
| Owner sees a published working version | K-018 §6 | not defined in the pipeline | minimal rule in `DEVELOPMENT_PIPELINE.md` + steering pipeline (operational, not architecture) | OK |
| Publication in the agreed environment | K-018 §7; Preview already used for K-006a/K-012a; Q1 | Preview = `98885cb` | Preview deployment from the local commit with the Vercel CLI (no git push, no production) | OK |
| Sign-in on the published app | v0.3 03; Q8 (O1) | K-016 code, auth OFF without mailer; migrations not applied | cannot be enabled without an email/sign-in provider and approved migrations | **BLOCKER → MASTER** |

## Not changed
Backend APIs, data model, authorization, approved architecture (v0.3 hashes), design package files.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | no new endpoint, module or service; fonts are static files of the page |
| domain | none | no data change |
| sequence-intake-to-report | none | same calls |
| state-case | none | no status change |
| state-evidence | none | no lifecycle change |
| target `uml/v0.3/*` | none | presentation only |

## Rework 1 (2026-11-19) — Hebrew / RTL and design conformity

### MANDATORY — DOCUMENT CONFORMITY GATE (re-run)
Re-read: `docs/architecture/v0.3/` 01 §4 p.0 and the scope table, 03 (browser languages), 04, 05 S3, 06 (privacy rules for logs), 08, 09 P08/D02, 10 M4; `APPROVAL.md` Q1–Q8; steering; contracts; design package `HANDOFF.md` §1–§10, `MICROCOPY.md`, `tokens.json`, `prototype/i18n.js` (he), `prototype/index.html` RTL rules; code of ui.ts, checklist-rules.ts, overview.ts, report/*. Base SHA `e1f3d9d`.

#### Architecture conformity
| Requirement | Document / section | Action | Result |
|---|---|---|---|
| EN/HE/RU/SR, full RTL for HE | v0.3 01 §4 p.0; 03; 04; 08; 09 P08 | HE UI (all 6 dictionaries + new keys), `dir=rtl`, RTL CSS | OK |
| SR Latin and Cyrillic | 01 §4 p.0; 04; HANDOFF §6 | Cyrillic UI switch (render-time transliteration, content stays Latin) | OK |
| RTL is not text-align:right | 04 «Приёмка» | logical properties, mirrored layout, isolates, bidi PDF | OK |
| UI language ≠ seller language ≠ report language | 04; HANDOFF §5 | report requested in the UI language; question text language stays its own field | OK |
| Stored language values | contract/migrations K-005…K-017 (`lang` CHECK ru/sr/en) | HE is display-only; server receives `en` for stored `lang` | OK (limit, see below) |
| No change of persisted contracts | contracts steering; overview-v0.2 | overview stays English in storage; translated display copy via optional `display_lang` (response only) | OK |
| Report and PDF | 01 §8; 05 S3 | complete RU/SR/HE `ReportStrings`; HE PDF with own bidi/RTL layout | OK |
| Privacy in logs | 06; privacy steering | no new logging | OK |
| Stretch label for "Hebrew RTL fully" | 01 scope table (stretch) | built because MASTER required it in the rework | OK |
| Hebrew question/answer language label | DB CHECK `seller_questions.lang` ru/sr/en | not widened (migration needs owner approval) | **LIMIT → MASTER** |
| Hebrew sign-in e-mail | K-016 mailer, O1 | no mailer configured; account `lang` CHECK ru/sr/en | **LIMIT → MASTER** |
| AI output in Hebrew | O4 (AI off) | AI text shown as produced; not translated | **LIMIT (AI off)** |

#### Design conformity (HANDOFF v0.1)
| Item | Section | Before | Action | Result |
|---|---|---|---|---|
| Hebrew UI strings | §0, §6, i18n.js | missing | full HE dictionaries (agent-written, terminology from i18n.js he) | OK (native review: §11.4) |
| `<html lang dir>` | §6 | lang only | `dir` set from UI language | OK |
| Logical properties | §6 | 2 physical margins | `.tag`, `.pbtn` → `margin-inline/block` | OK |
| Mirror chevrons, not other icons | §6 | — | chevrons are bidi-mirrored characters; icons not mirrored | OK |
| Character mirrors in RTL | §4, §6 | no | `[dir=rtl] .char{transform:scaleX(-1)}` | OK |
| HE: no letter-spacing/uppercase; mono → Plex Sans Hebrew 600 | §6 | no | RTL overrides for tags, labels, save state, counters | OK |
| Bubble font in HE | §4 | Caveat (no Hebrew) | Plex Sans Hebrew 500 | OK |
| Hebrew font self-hosted, OFL | ASSETS-LICENSE | not included | 4 woff2 (Hebrew subset) + README | OK |
| `dir=ltr` on URL/e-mail inputs; `lang`/`dir` on other-language blocks | §6 | no | inputs `dir=ltr`; seller texts `dir=auto` + `lang` | OK |
| LanguageButton `aria-label="Language: <name>"` | §4 | code only | added | OK |
| SaveState in the top bar (`role=status`, polite) | §1.4, §4 | per item only | top-bar save state; offline shown honestly ("changes are not saved") | OK (offline queue: not built, see below) |
| NoteField autosave ~600 ms | §4 | on blur | debounced input + blur | OK |
| StatusTiles = native radios in fieldset/legend | §4, §7 | buttons `aria-pressed` | radio group | OK |
| Filter chips, critical triangle + sr text, "n critical not checked" | §4 ChecklistRow | none | chips All/Check first/Open/Done; marks; coverage line | OK |
| PhotoGrid remove button per thumbnail | §4 | only in viewer | 36 px × button "Remove photo n" | OK |
| SellerDisplay "Larger text" | §4 | none | toggle | OK |
| Focus to heading on route change | §7 | none | heading `tabindex=-1` focused | OK |
| Errors `role=alert` | §7 | some `status` | photo/question/report errors → alert | OK |
| Desktop ≥1024 sidebar | §2, §8 | bottom tabs everywhere | tabs become inline-start sidebar | OK |
| Overview order Check first → Claimed → known → Not known yet | §3 | facts first | reordered | OK |
| First-run splash, Skip intro, ≤1.6 s, "not a licensed engineer" | §1.7, §5, §10 | none | splash overlay, once | OK |
| Generated texts in UI language | §0 (i18n), 04 | EN overview, EN report body | overview display localizer (RU/SR/HE); report strings complete | OK |
| ≥1280 companion column | §2, §8 | — | not built | **GAP (layout extra; reported)** |
| Offline queue (IndexedDB), photo retry veil | §9 | — | not built; needs an offline sync design | **NO BASIS in K-018 → MASTER** |
| Thinking stage events, plans teaser, costs, versions, delegate, agents, risks, progress routes | §2, §5 | — | outside the K-018 screen list; costs/versions/delegate are roadmap in v0.3 | **NOT IN SCOPE** |
| Language suggestion from `navigator.language` | §5 | default RU | not changed (would change the default of existing tests/users) | **GAP (reported)** |

### UML impact (rework)
| Diagram | Impact | Reason |
|---|---|---|
| component | none | no new endpoint or module; `overview-i18n.ts` (property-intake) and `bidi.ts` (report) are internal files |
| domain | none | no data change; HE is display-only |
| sequence-intake-to-report | none | same calls; optional `display_lang` / `lang=he` parameters on existing endpoints |
| state-case | none | no status change |
| state-evidence | none | no lifecycle change |
| target `uml/v0.3/*` | none | presentation only |

## Rework 2 (2026-11-20) — stored Hebrew and published check
| Requirement | Document / section | Action | Result |
|---|---|---|---|
| HE must not be replaced by EN in stored data | MASTER rework 2; v0.3 01 §4 p.0, 04 (UI ≠ seller ≠ report language) | `Lang`/`UiLang` + `he`; page sends the UI language | OK |
| Stored language CHECKs | contracts steering (additive change) | migration `20261120000000_hebrew_lang_v0_1` (CHECK only, idempotent); applied to development after approval | OK |
| DB without the migration | privacy/honesty (no hidden substitution) | 503 `language_not_ready`, localized message | OK |
| Account language | v0.3 03 (user profile: UI language) | sync on switch and at sign-in | OK |
| Browser language suggestion | HANDOFF §5 Language | first run only, manual choice kept | OK |
| ≥1280 companion column | HANDOFF §2, §8 | character + tip at inline end | OK |
| Questions on a DB without K-006b table | found on Preview | repository works without `seller_translations` | OK |
| Offline queue (IndexedDB) | HANDOFF §9 | not in v0.3 requirements for K-018 | NO BASIS → MASTER |

### UML impact (rework 2)
| Diagram | Impact | Reason |
|---|---|---|
| domain | `lang : ru \| sr \| en \| he` on InspectionCase and Account, note on migration | stored value set widened |
| component, sequence, state-case, state-evidence, target `uml/v0.3/*` | none | no new endpoint/module/state |
| `uml/README.md` gap 7 | updated | languages now partial only by the pending migrations |

## Rework 3 (2026-11-20) — research entry; KCF-001

### MANDATORY — DOCUMENT CONFORMITY GATE (re-run before code)
Read: `docs/architecture/v0.3/` README, 01–10, `APPROVAL.md` (Q1–Q8); `docs/architecture/DEVELOPMENT_PIPELINE.md`; `.kiro/steering/*`; `docs/architecture/uml/` (component, domain, sequence-intake-to-report) and `uml/v0.3/`; Field Notebook v0.1 `HANDOFF.md` §2 routes `#/start`, `#/intake`, §5 Intake; code `modules/inspection-case/ui.ts` (`viewStart`, `viewResearch`, `runAnalysis`, `render`), `modules/materials/http.ts`, `modules/inspection-case/http.ts` (demo path), `modules/account/config.ts`. Base SHA `02cbfbb`.

Finding before code: the published app (sign-in not available) used `viewStart` with two `data-demo` primary buttons → **CONFLICT** with E1–E3 below (recorded as KCF-001, `docs/kiroween/KIRO-CREW-FIELD-REPORT.md`).

| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |
|---|---|---|---|---|
| E1 | Main entry = account + normal intake; Demo API not the main entry (APPROVAL Q1; 03 «Слои доступа»; 09 «K-012b не окончательный вход») | start screen has no `data-demo` buttons in any language and any access mode | `viewStart` → `viewResearch`; `render` routing | dpl_4wFN…: 0 demo buttons, HE and EN, sign-in not available — OK |
| E2 | New research from the user's materials (01 §4 p.1; 04 screen 4) | one research screen with text, PDF, photos, link and "Analyse" | `viewResearch` (`data-m=text/file/url/run`) | text + PDF + PNG + link added on the published page — OK |
| E3 | No house/apartment choice; type detected by the system (01 §3, §4 p.3, p.6; 04 screen 4, «Приёмка»; 09 P10, P13, A06, D05) | no type choice on the screen; type comes from `PropertyTypeClassifier` | `viewResearch`; `IntakeService` / `classify.ts` | no type control on the screen — OK; example: type from intake (see E5) |
| E4 | Prepared sets are examples of materials, loaded the normal way (01 §3; 02; 03 table; 04 screen 4) | one collapsed secondary section; it runs through the server intake | `details[data-m=samples]`; `runAnalysis` → materials API (signed in) or demo intake (no account) | section collapsed by default — OK; example run: see RUN.md |
| E5 | Type and checklist from the materials (01 §4 p.6) | example opens "What we learned" and a checklist made by the rules | `openDemo` → `IntakeService` → `generateAdaptiveChecklist` | see RUN.md (rework 3) |
| E6 | URL is kept, not fetched (01 §4 p.3; K-017 pipeline) | the page says the link is not opened or read | `viewResearch` `data-m=url-note`; `materials/pipeline.ts` | note shown in HE/EN — OK |
| E7 | Own materials stored only in the user's private portfolio (Q1, Q4; 06) | without an account nothing is stored and the reason is shown | `runAnalysis` (no account branch); `materials/http.ts` (403/401) | own text+PDF+photo+link → "needs a signed-in account… nothing was saved"; API without session → 401 — OK (blocker B1) |
| E8 | Field Notebook v0.1, RU/SR/EN/HE, RTL, mobile (04; HANDOFF §6, §8) | kept | `ui.ts` CSS/i18n | HE `dir=rtl`, EN `ltr`, 390 px screenshots — OK |

Blocker B1 (not implementable without the owner, Q8/O1): the main flow with own materials needs a signed-in account on the published app: sign-in delivery (O1: provider or mailer, a new processor and secret) + `AUTH_ENABLED`, `APP_BASE_URL` in the Preview environment + migrations `20261111050000`, `20261119000000`, `20261119010000` on Neon development.

### UML impact (rework 3)
| Diagram | Impact | Reason |
|---|---|---|
| component, domain, sequence-intake-to-report, state-case, state-evidence, target `uml/v0.3/*` | none | same endpoints and data; only the page's start screen and routing change |

## Implementation order (2026-11-20) — OTP, accounts, RLS, material protection, script switch

Basis: MASTER «K-018 — IMPLEMENTATION ORDER» (D10, D11 accepted); working basis `final-db-design-2026-11-20.md` (F.4 source classes). Agent-written.

### MANDATORY — DOCUMENT CONFORMITY GATE

| requirement | document / section | action | status |
|---|---|---|---|
| Email → 6-digit code → confirmation → account; no magic links | MASTER order p.1; final DB design D.1; v0.3 09 §H O1 (closed by the owner's order; recording in `APPROVAL.md` is the owner's act, D0) | Neon Auth email OTP provider; K-016 link code removed | OK |
| Codes sent and checked by Neon Auth; no own OTP, no codes in DB, no duplicate sessions | MASTER p.1; final DB design D.1, C (migration 6 revised) | `NeonAuthOtpProvider`; `auth_sessions`, `auth_email_tokens` removed from the unapplied migration | OK |
| Verified email in `accounts`, linked to the Neon Auth id; kept for future fiscal documents | MASTER p.2; final DB design B.2, B.3 | `accounts.auth_user_id` unique; email linked once | OK |
| Several portfolios per account; one case → one portfolio | MASTER p.2; final DB design B.2; O11 concept | `client_portfolios.name`, `is_default`; `portfolio_create`; `portfolio_id` on analyze | OK |
| Foreign cases not readable/changeable; server-side chain session → account → portfolio → case | v0.3 01 §3, 03; MASTER p.2 | `canAccessCase`, `targetPortfolio`; 404 for foreign | OK |
| RLS; no BYPASSRLS role for user operations | MASTER p.2; final DB design F.2 | migration `20261120010000_rls_v0_1.sql`, role `yle_app`, `withAccountRls` helper | OK (helper not yet wired into handlers — stated) |
| Agency compatibility (O11) without full B2B | MASTER p.2; O11 concept; v0.3 roadmap | `owner_type = workspace` reserved, no access path | OK |
| Flow: new research → upload → analysis → checklist → report; type by the system | v0.3 01 §3–§4, 04 screen 4, Q1 | unchanged entry; own-materials e2e test | OK |
| URL saved, page not read; rules analysis not presented as AI | v0.3 06; safety steering | texts and `aiStatus` unchanged; `blocked_privacy` added | OK |
| Protection classes public / private / mixed; `ai_allowed`; never send unconfirmed material | MASTER p.4; final DB design F.4; D10 | `mask-v0.2`, `protectSources`, material columns, protected copy in storage | OK |
| D11: exact address to external AI only when needed for this research | D11 | `withholdAddress`; user checkbox `exact_address_for_ai` | OK |
| No fake OCR or face detection | MASTER p.4; safety steering | images private, never analysed; UI says so | OK |
| «Pismo: Latinica \| Ћирилица» instead of «Ћир»; RU, SR Latin, SR Cyrillic, EN, HE (RTL); Field Notebook kept; no demo choice | MASTER p.5; Rework 3 gate | radio group in header (SR only) | OK |
| Apply migrations, enable Neon Auth, secrets, push/deploy | MASTER p.7 (forbidden) | not done | NO BASIS for this task → one request to MASTER |
| Change approved architecture | development-pipeline steering | not done | — |

### Traceable table (pipeline step 0a)

| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |
|---|---|---|---|---|
| I-1 | OTP sign-in (MASTER p.1, D.1) | email → 202 same answer; 6-digit code; wrong / expired / too many attempts / unavailable shown in RU/SR/EN/HE; resend with cooldown; no link texts | `modules/account/neon-auth.ts`, `http.ts`, `ui.ts` `viewSignIn`/`sendCode`/`verifyCode` | needs Neon Auth on dev (blocker) |
| I-2 | Account by Neon Auth id (p.2) | first verify creates account + default portfolio; same email links once; second account separate | `modules/account/neon.ts` | needs migrations on dev |
| I-3 | Several portfolios (p.2) | create (≤20, name ≤80), list, filter; analyze puts the case into the chosen own portfolio; foreign portfolio → 404 | `access.ts` `targetPortfolio`, `http.ts` `portfolio_create`, `ui.ts` `viewPortfolio` | needs migrations on dev |
| I-4 | Isolation (p.2, v0.3 01 §3) | B gets 404 on A's case, report, materials, item, portfolio | `access.ts` `canAccessCase` + handlers | needs migrations on dev |
| I-5 | RLS (p.2, F.2) | on Postgres 16: A sees only A, B only B, no foreign update, `yle_app` without BYPASSRLS | `20261120010000_rls_v0_1.sql`, `modules/storage/rls.ts` | not applied |
| I-6 | Protection classes (p.4, F.4, D10) | listing = public (agency contact kept, private persons masked); seller/official = mixed; image or user mark = private, never sent; columns stored; protected copy in private storage | `property-intake/privacy.ts`, `materials/pipeline.ts`, `materials/http.ts` | needs migration on dev |
| I-7 | Address (D11) | street withheld from AI unless marked; kept in the stored research | `withholdAddress`, `analyze` | needs AI on Preview |
| I-8 | Script switch (p.5) | SR only; radio group «Pismo: Latinica \| Ћирилица»; whole UI transliterates; email not; other languages no switch; HE `dir=rtl` | `ui.ts` `header`, `cyrUi` | can be checked on Preview after deploy |
| I-9 | Own materials end to end (p.6) | OTP → own text + PDF + PNG + link → overview → seeded checklist → mark → HTML + PDF report → other account 404 | whole stack | needs the blocker resolved |

### UML impact (implementation)

| diagram | change |
|---|---|
| component | `/api/account` actions: `send_code`, `verify_code`, `portfolio_create`; condition `NEON_AUTH_BASE_URL` |
| domain | `AuthSession`, `SignInLink` removed; `NeonAuthUser` (external, untested live); `Account.auth_user_id`; portfolios `1..*`; `MaterialDerivative`; material class columns; RLS note |
| sequence | step 0 = Neon Auth email OTP |
| state-case | none: case states unchanged |
| state-evidence | none: photo evidence states unchanged |

## Documentation correction — v0.3 rev2 (2026-11-21, K-018)
Agent-written. Owner decisions R1–R8 (`docs/architecture/v0.3/APPROVAL.md`) change these earlier K-018 items; the sections above stay as history.

| Earlier K-018 item | rev2 | Follow-up (code, later task) |
|---|---|---|
| jury release plan P1–P7 | cancelled (R1) | none |
| Production deploy only manual (`vercel.json`) | CI/CD with automatic deployment (R3) | replace with the CI/CD setup |
| `MATERIALS_MODE=fictional_only` | temporary until O6/O7 (R8) | confirmation flow with stored fact, date, terms version (R5) |
| `ai_allowed` blocks photos/documents | withdrawn (R6) | send materials the operation needs; keep `source_class`, D11 |
| rules analysis while AI off | one provider, one multimodal model, one main call per operation (R4) | connect the API after the owner names model and budget |

UML impact: `uml/v0.3/component-v0.3.puml` (judging environment replaced by Production; privacy component text). Implemented-state diagrams unchanged (code unchanged).
