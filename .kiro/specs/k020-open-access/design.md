# K-020 Stage A — Open access (design)

Agent-written (Kiro Crew coordinator session). Base SHA `8088b62` (`main`).

## MANDATORY — DOCUMENT CONFORMITY GATE
Read: `docs/architecture/v0.3/` README, 01 §3–§4, 03, 04, 05, 06 §4a/§9, 09 P08, `APPROVAL.md` (R1–R8); steering files;
specs K-012b, K-016, K-017, K-018; design package `docs/design/claude-v0.1/design/` (HANDOFF §6/§8/§10, MICROCOPY, character);
code `modules/inspection-case/ui.ts`, `modules/materials/http.ts`, `modules/account/access.ts`, `modules/inspection-case/neon.ts`.

| Requirement | Document / section | Action | Result |
|---|---|---|---|
| Open welcome page, no sign-in first | MASTER K-020 A1 (owner); v0.3 01 §4 p.0–1, 04 screen 1 | landing view before any account call result | OK (owner decision; replaces K-018 "entry is the account", Q1 text) |
| Greeting text | MASTER A2; 06 (no certified conclusions) | microcopy in RU/SR/EN/HE, preliminary wording | OK |
| Five languages, chosen at start | MASTER A3; 01 §4 p.0 | picker on the landing; SR Latin/Cyrillic as two options | OK |
| No in-session switch | MASTER A3 (owner) vs 09 P08 «смена языка» | header language buttons and script switch removed | OK — owner decision has priority; P08 text not edited (CR to MASTER, v0.3 08) |
| Guest without e-mail | MASTER A4 (owner) vs 01 §3 (account) | guest case = case without portfolio, own access token (existing legacy model, K-004…K-012b) | OK — owner decision; no new table |
| Guest isolation | 01 §3, §6; 03 | case token (24 random bytes, only its hash stored), 404 for others; portfolio cases still need the owner's session | OK |
| Mass requests / AI budget | 03; R4 | per-client (HMAC key, no raw IP) and global hourly limit of new guest cases, counted from `case_events` under an advisory lock; per-case limits of analyses and AI report drafts for guest cases; checked BEFORE the AI call | OK |
| Confirmation for own materials | 06 §4a (R5) | required for every non-admin request with own materials; guests: case event `materials.confirmed` (fact, date, terms version) — table `processing_confirmations` needs an account | OK |
| Demo with real AI | MASTER A4; Q1 (normal intake) | «Try a ready example» = normal intake with the prepared fictional sample set, real AI | OK; `?action=demo` stays in code (Q1) |
| Neon Auth kept | MASTER A4 | «Sign in to my account» on the landing | OK |
| Characters | MASTER A1/A5; HANDOFF §8 | existing six poses (greet on landing) | OK |
| Stages B–D | MASTER order | not in this task | NO BASIS yet (after owner acceptance) |

## Design
- UI (`modules/inspection-case/ui.ts`): new `viewLanding` (greeting, what/for whom/how/result, 5-language picker, two
  actions, sign-in link, «continue» for a saved guest case or the account). A browser session marker
  (`sessionStorage['yle.session']`) is set when the user starts; without it the landing shows. Header language buttons
  and the Serbian script group are removed; script is part of the language choice. Guest research sends `x-case-token`
  for its own case and keeps the case token returned at creation. Sign-out returns to the landing.
- Server (`modules/materials/http.ts`): anonymous same-origin POST `?action=analyze` without `case_id` is a guest
  request when guests are enabled (`GUEST_ACCESS` not `off`). Limits (`guestPolicy`, env can only lower):
  new guest cases 5 per client per hour, 60 per hour in total; analyses per guest case 6; AI report drafts per guest
  case 5 (`modules/report/service.ts`). New repository method `createGuestCase` (same lock and count as the demo).
- No new endpoint, table or migration.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | no new component or endpoint |
| domain | none | no new table; guest case = existing case without portfolio entry |
| sequence | none | intake sequence unchanged; only who may start it |
| state-case | none | case states unchanged |
| state-evidence | none | evidence unchanged |

## Traceability (user-facing)
| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |
|---|---|---|---|---|
| A1 | open page (K-020 A1) | root shows landing, no e-mail field, texts in 4 UI languages | `viewLanding` | Production, signed out, 390 px |
| A2 | greeting (A2) | greet pose + greeting bubble | `viewLanding` | screenshot |
| A3 | 5 languages (A3) | picker with 5 options; no `[data-lang]` in header after start | `viewLanding`, `header` | screenshot per language |
| A4 | guest scenario (A4) | own text → analysis → overview without OTP | `runAnalysis`, materials handler | live API + browser |
| A4 | demo, real AI (A4) | sample analysed by gpt-5-mini | materials handler | live API (`analysis.status`) |
| A4.3 | isolation (A4) | other guest / no token → 404; limits → 429 | access, `guestPolicy` | live API |
| A4.4 | confirmation (06 §4a) | own materials without confirmation → 400 | materials handler | live API |
