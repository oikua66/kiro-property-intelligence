# K-016 Design

## MANDATORY — DOCUMENT CONFORMITY GATE
Read: `docs/architecture/README.md`; `docs/architecture/v0.3/README.md`, 01–10, `APPROVAL.md`; `.kiro/steering/*` (architecture, contracts, development-pipeline, evidence-policy, privacy, safety); `contracts/*.schema.json`; `infra/database/neon/*.sql`; `modules/inspection-case/{auth,http,neon,types,demo,ui}.ts`, `evidence/http.ts`, `questions/http.ts`, `modules/report/service.ts`, `api/*.ts`; UML `docs/architecture/uml/` and `uml/v0.3/`. Base SHA `4828a9b`.

| Requirement | Document / section | Code state (`4828a9b`) | Plan | Result |
|---|---|---|---|---|
| Normal sign-in, no technical tokens on screen | v0.3 01 §3; 03 «Регистрация и сессии», «Слои доступа»; steering architecture | no accounts; bearer case token in `localStorage`; K-012b demo path | `modules/account`, `/api/account`, cookie session; page sign-in | OK |
| Auth provider choice | v0.3 03 «Провайдер … ещё не утверждены»; 09 §H O1; Q8 | — | comparison below; recommend to owner; build behind `AuthProvider` port + built-in email-link provider (tests/local) | OPEN for owner (O1), independent part OK |
| No own password storage/crypto | K-016 §3; v0.3 03 | — | passwordless email link; Node `crypto` random tokens + SHA-256 hashes (same as existing case tokens) | OK |
| Email verify, recovery, enumeration, brute force, fixation, CSRF | v0.3 03; 06 §4 | — | link = verification; recovery = new link; identical answers; per-client/per-email limits; new session id per sign-in; SameSite=Lax + Origin check | OK |
| Portfolio, shared Property identity | v0.3 01 §6; 03; Q4; 10 glossary | one `properties` row per case | `client_portfolios`, `portfolio_entries` (case unique); Property untouched | OK |
| Future organization owner | v0.3 01 §2, 03 (B2B roadmap) | — | `owner_type` column with check `('account')`; Organization only in UML `<<roadmap>>` | OK |
| Server authorization chain | v0.3 03; steering architecture | each handler: server token or `verifyAccess(case token)` | shared `resolvePrincipal` + `CaseAccess` in all four handlers | OK |
| Case token must not open a portfolio case | v0.3 03 «Авторизация не должна зависеть только от знания UUID или … token» | token opens any case it belongs to | owned case: token ignored | OK |
| Keep legacy flows | v0.3 03 «временный механизм v0.2»; Q1 | demo path, case tokens | unchanged for cases without portfolio | OK |
| Ownership outside M0 | steering contracts; Q4 | — | new tables only; M0 unchanged | OK |
| New contracts declared and versioned | steering contracts; Q8 | none | `Account v0.1`, `ClientPortfolio v0.1`, `AccessGrant` = owner check (no table yet) in `modules/account/types.ts` + domain UML | OK |
| Additive migration, not applied | steering; K-016 §12 | — | `20261119000000_accounts_portfolios_v0_1.sql` | OK |
| No PD in logs; minimal profile; export/delete prepared | steering privacy; v0.3 06 §4–5 | — | email never logged; profile = email, lang, created; export JSON; deletion request recorded | OK |
| Legal completeness not claimed | steering privacy; 06 §10 | — | UI text says Terms/Privacy pending | OK |
| Real email delivery | v0.3 06 §6 (processor), privacy steering | — | needs mailer provider = new processor + secret → owner | OPEN for owner |

No conflict that blocks the independent part.

## Auth provider comparison (O1, for the owner)
| Option | Security | Email + recovery | Isolation | Cost | Independence | New infra | Privacy |
|---|---|---|---|---|---|---|---|
| **Neon Auth** (Managed Better Auth) | mature library, managed sessions, JWT (EdDSA) verifiable server-side | verification, email OTP, magic link, reset; shared SMTP for development, custom SMTP for production | users in `neon_auth` schema on the same branch; app still enforces ownership | part of the Neon project; plan limits **not verified** | Better Auth API, data in our Postgres; SDK wrapper `@neon/auth` | none; requires AWS region (ours: eu-central-1) and no IP Allow (not checked) | stays in Neon; production SMTP = new processor |
| Better Auth self-hosted on Vercel | mature OSS, we run it | yes, our mailer | our tables | free + mailer | high | new dependency + mailer secret | mailer = processor |
| Auth.js | mature, Next.js-oriented; our functions are plain Node | email provider needs mailer | adapter tables | free + mailer | high | adapter work | mailer = processor |
| Clerk / Auth0 | strong, managed | yes | external user store | paid above free tier | low | none | user data leaves our stack; DPA/transfer |
| Supabase Auth | — | — | — | — | — | — | excluded by owner rule |
| Built-in email link (K-016) | no passwords; random single-use hashed tokens; our code to maintain and review | link; recovery = new link | our tables | mailer only | full | none | mailer = processor |

**Recommendation:** Neon Auth (Managed Better Auth) with email OTP or magic link — no extra service for development, data stays in the existing Neon project, mature session handling. Keep the `AuthProvider` port so the K-016 built-in provider remains the test/local implementation and a fallback. Owner actions: (1) enable Neon Auth on the `development` branch (Neon change), (2) trusted domains for Preview, (3) production custom SMTP provider (new processor + secret), (4) apply the K-016 migration on `development`.

## Components
- `modules/account/` (new): `types.ts` (Account, Session, ClientPortfolio, PortfolioEntry, `AuthProvider`, `AuthMailer`, errors), `email-link.ts` (`EmailLinkAuthProvider`), `neon.ts` (`NeonAccountRepository`), `mailer.ts` (`MemoryMailer`, `DevConsoleMailer`, `selectMailer`), `config.ts` (`authConfig(env)`), `session.ts` (cookie read/write), `access.ts` (`resolvePrincipal`, `CaseAccess`), `http.ts` (`createAccountHandler`), `index.ts`.
- `api/account.ts` (new Vercel function).
- Changed: `modules/inspection-case/http.ts`, `evidence/http.ts`, `questions/http.ts`, `modules/report/service.ts` → shared principal/access; `NeonCaseRepository.createCase(input, { portfolioId })` writes `portfolio_entries` in the same transaction; `api/{case,evidence,questions,report}.ts` pass the auth service; `scripts/dev-server.ts` serves `/api/account`; `modules/inspection-case/ui.ts` sign-in, portfolio, account panel.

## Flows
- `POST /api/account?action=request {email, lang?}` → 202 `{status:"sent"}` always (400 only for malformed email; 429 over per-client limit).
- Email link: `${APP_BASE_URL}/#signin=<token>`; page reads the fragment, removes it, `POST ?action=complete {token}` → 200 + `Set-Cookie: yle_session=…`.
- `GET ?action=me`, `POST ?action=signout`, `GET ?action=portfolio`, `PATCH ?action=profile {lang}`, `GET ?action=export`, `POST ?action=delete_request`.
- Case creation with session: `POST /api/case {intake:{fixture|sources}}` → 201 without `accessToken`.

## Access rule (`CaseAccess.allowed(principal, caseId)`)
1. server token → allow;
2. owner = `portfolio_entries` owner of the case; if owner exists → allow only when `principal.account.id === owner.accountId`;
3. no owner (legacy) → allow when the case token matches (`verifyAccess`).
Denied → 404 (no existence leak). No principal → 401.

## Data (migration prepared, not applied)
`accounts(id, email unique, email_verified_at, lang, status, created_at)`, `auth_sessions(id, account_id, token_hash unique, created_at, expires_at, revoked_at)`, `auth_email_tokens(id, email, token_hash unique, client_key, created_at, expires_at, used_at)`, `client_portfolios(id, owner_type check ('account'), owner_account_id unique, created_at)`, `portfolio_entries(id, portfolio_id, case_id unique, property_id, created_at)`, `account_deletion_requests(id, account_id, status check ('requested'), requested_at)`.

## Rejected
- Passwords with our own hashing: task forbids own password storage when a mature option exists.
- Token in query string: ends up in logs and Referer; fragment is not sent to servers.
- Removing K-012b: Q1 keeps it; no history rewrite.
- Implementing B2B tables now: roadmap only.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | updated | new `/api/account`, `modules/account`; handlers use shared access |
| domain | updated | 6 new tables `<<migration_pending>>` |
| sequence-intake-to-report | updated | step 0 sign-in; case creation into portfolio; access chain |
| state-case | none | no status change |
| state-evidence | none | lifecycle unchanged; only access check |
| target `uml/v0.3/*` | updated | Account/Session, Client Portfolio, authorization move from planned to `untested_live`/`migration_pending` where code exists |

## Later change (K-018 implementation order, 2026-11-20) — appended note, the text above is kept as history
The sign-in-link part of this design (mailer, `auth_email_tokens`, `auth_sessions`, `#signin=` fragment) was replaced before any migration was applied: sign-in is now Neon Auth email OTP (6 digits), accounts carry `auth_user_id`, an account can have several portfolios. See `.kiro/specs/k018-field-notebook-ui/design.md` (Implementation order) and `final-db-design-2026-11-20.md`.
