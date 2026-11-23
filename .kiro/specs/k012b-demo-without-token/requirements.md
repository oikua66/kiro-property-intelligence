# K-012b Requirements — demo cases without a server token

## Context
Up to K-012a the start page asked for the server token (`CASE_API_TOKEN`) before a visitor could open the demo apartment or house. On Vercel Preview that means the token must be typed into a browser, which exposes it and blocks testers who do not have it.

## Requirements (EARS)
1. WHEN a visitor presses "demo apartment" or "demo house", THE system SHALL create a case without the visitor entering any server token.
2. THE system SHALL never send `CASE_API_TOKEN` to the browser, store it in the page, or require it in the page.
3. WHEN a demo case is created, THE system SHALL return a new access token scoped to that case only.
4. THE demo path SHALL accept only the prepared fictional fixtures (`apartment`, `house`); it SHALL reject arbitrary profiles, sources or URLs.
5. THE existing admin creation path (`POST /api/case` with profile or intake) SHALL keep requiring the server token; a case token SHALL get 403 and no token 401.
6. WHILE the number of demo cases created in the last hour reaches the per-client limit (default 5) or the global limit (default 60), THE system SHALL refuse with 429 and `retry-after`, and SHALL create nothing.
7. THE rate limit SHALL be enforced inside the same database transaction as the case creation, so parallel requests cannot exceed it.
8. THE system SHALL NOT store raw client IP addresses; it stores a pseudonymous HMAC key.
9. IF a browser request comes from another site (`Origin` host differs from the request host), THEN THE system SHALL refuse it with 403.
10. THE demo path SHALL be on by default outside Vercel Production and off in Production unless `DEMO_CASES_ENABLED=true`; `DEMO_CASES_ENABLED=false` SHALL always turn it off. Environment values may only lower the limits.
11. THE change SHALL need no migration and no new table; it SHALL use Neon development only and not change Production.
12. THE page SHALL show plain messages in RU/SR/EN when the demo is busy (429), off (403) or fails.

## Out of scope
Push, deploy, migrations, Production changes, paid resources (no Redis/KV/WAF), secret changes, CAPTCHA.
