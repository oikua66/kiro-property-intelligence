# K-016 Requirements — user authentication and private property portfolios

Source of truth: APPROVED v0.3 rev1 (`docs/architecture/v0.3/`, 2026-11-19) and owner decisions Q1–Q8 (`APPROVAL.md`).
Owner decision still open: O1 (auth provider and session model). Per Q8 it is taken before the production provider is wired; K-016 builds everything behind an `AuthProvider` port and one built-in, testable provider.

## Requirements (EARS)

### Account
1. WHEN a visitor enters an email and asks to sign in, THE system SHALL send a single-use sign-in link and SHALL answer the same way whether or not an account exists (no enumeration).
2. WHEN the visitor opens a valid link, THE system SHALL create the account on first use (registration), mark the email verified, start a new session and set an HttpOnly, SameSite=Lax, Secure (outside local http) session cookie.
3. Sign-in links SHALL expire after 15 minutes, work once, and be stored only as hashes; the token SHALL travel in the URL fragment, not in a query string.
4. WHEN the user signs out, THE system SHALL revoke the session server-side and clear the cookie; protected operations SHALL then answer 401/404.
5. Access recovery SHALL be the same email-link flow; it SHALL NOT disclose whether an account exists.
6. THE profile SHALL contain only email, preferred UI language and creation date. No other personal field is required.
7. THE system SHALL limit sign-in requests per client and per email; over the per-client limit it answers 429; the per-email limit is applied silently.
8. THE user SHALL be able to read their profile, export their account and portfolio data (JSON) and file an account deletion request; deletion itself is recorded, not executed automatically (labelled in UI and API).
9. THE UI SHALL never show `CASE_API_TOKEN`, server keys, S3 credentials or session tokens; secrets SHALL NOT appear in URLs (except the one-time link in the fragment), browser logs or error bodies.

### Portfolio
10. EACH account SHALL have exactly one personal Client Portfolio created with the account.
11. WHEN a signed-in user creates a research from intake (own sources or a prepared sample set), THE system SHALL create the Inspection Case and its portfolio entry in one transaction and SHALL NOT return a case access token.
12. THE portfolio list SHALL show only the user's own entries (case, property type/area/city, status, dates).
13. Property identity MAY be shared later (Q4); a match SHALL never make another client's case, evidence or report visible.
14. THE data model SHALL allow a future organization owner (Agency, roadmap) without implementing B2B.

### Authorization
15. EVERY case, checklist, evidence, question/translation and report operation SHALL be authorized on the server along Session → Account → Portfolio → Case → Evidence/Report.
16. A case that belongs to a portfolio SHALL be reachable only by its owner's session or the server token; knowing its UUID or any case token SHALL NOT grant access (404).
17. Legacy cases without a portfolio entry (K-004…K-012b) SHALL keep working with their own case token.
18. Cookie-authenticated state-changing requests from another origin SHALL be refused: `/api/account` answers 403; on the case, evidence, question and report APIs the cookie is ignored, so the request has no user (401).

### Privacy and operations
19. Logs SHALL NOT contain emails, tokens or document content; errors expose no details.
20. Sign-in SHALL be off (503 "not available here") unless `AUTH_ENABLED=true`, a mailer and `APP_BASE_URL` are configured; the existing page SHALL keep working without it.
21. THE schema change SHALL be an additive migration, prepared but NOT applied.
22. THE K-012b demo path SHALL stay in code (Q1), SHALL NOT be the main entry, and SHALL be shown only when sign-in is not available.

## Acceptance criteria (observable)
| # | Scenario | Verified by |
|---|---|---|
| AC1 | A registers via link and is signed in | `tests/modules/account/account.http.test.ts` |
| AC2 | B registers separately; different account and portfolio | same |
| AC3 | A creates a case from intake; it appears only in A's portfolio; no access token in the response | same |
| AC4 | B cannot read or change A's case, items, overview | `tests/modules/account/isolation.test.ts` |
| AC5 | B cannot get A's photo or PDF/HTML report | same |
| AC6 | Direct UUID access and a case token on a portfolio case → 404 | same |
| AC7 | After sign-out protected calls fail | account.http test |
| AC8 | Request for unknown and known email gives identical answers | account.http test |
| AC9 | A and B both start from the same prepared sample set → separate cases, no cross visibility | isolation test |
| AC10 | Legacy case token, server token, demo path still work | isolation test + existing suites |
| AC11 | No email or token in console output during the flow | account.http test |
| AC12 | Page: sign-in screen, portfolio, new research, sign-out; no token fields | `tests/modules/account/ui.test.ts` (jsdom) |

All of the above run on pg-mem with an in-memory mailer. Real email delivery, the production auth provider and live Neon are **not** verified in K-016.
