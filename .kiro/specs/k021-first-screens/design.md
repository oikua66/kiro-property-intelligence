# K-021 — design

Agent-written (Kiro Crew coordinator session). Base SHA `bfebd8a` (`main`, equal to GitHub `main` at start).

## MANDATORY — DOCUMENT CONFORMITY GATE
| Requirement | Document / section | Action | Result |
|---|---|---|---|
| Card first, extraction only | MASTER K-021 §1 + owner clarification | call 1 prompt: readings, claims, card; plan items dropped server-side | OK |
| «Анализировать» = call 2 | owner clarification; v0.3 rev2 R4 (one main AI call per operation) | one call per press, over stored data | OK |
| No hidden analysis | owner clarification | `findings.risks/sellerQuestions/directions = []` after call 1 | OK |
| Nothing invented | 06; safety steering | every card item kept only with a quote found in its source | OK |
| Price vs district | K-021 §4 (only verified market data) | not shown; call 2 told not to judge price | OK (no market data source) |
| Viewing originals | 06 §4 (private, server check) | `GET /api/materials?case_id&action=original&material_id` after `canAccessCase`; no-store, sandbox CSP | OK |
| Data minimisation | 06 §4 | call 2 gets the sources as stored in the overview (what call 1 already received, masked; private ones excluded) | OK |
| Clarify once | K-021 §5 | event `analysis.clarified`; second → 409 | OK |
| Confirmation | 06 §4a (R5) | the clarification is own material → confirmation required | OK |
| Inspection unchanged | K-021 §6 | navigation only | OK |
| Guest limits | K-020 | AI drafts per guest case also cap «Analyse»; hourly guest AI cap; both counted in `ai_analysis_runs` | OK |

## Design
- `modules/property-intake/openai.ts`: `system()` = extraction + card (`AI_PROMPT_VERSION intake-ai-v0.3`); `assess()` = call 2
  (`assess-ai-v0.1`): talk {summary, liked, doubts, unknown, kit, cleared} + risks/questions/directions, quotes validated.
- `types.ts`: optional `AIFindings.card` (ObjectCard), `assessedAt`; `EngineerTalk`. Overview stays `overview-v0.2` (optional fields).
- `modules/materials/http.ts`: `POST ?action=assess&case_id=` → new overview (plan + card) + event `analysis.talk`;
  `clarification:true` on analyze; `GET ?action=original`.
- UI (`modules/inspection-case/ui.ts`): views `card`, `talk`, `clarify`; waiting view with the original `thinking`/`guide`
  poses taking turns, a paper sheet and a gauge (CSS, only under `prefers-reduced-motion:no-preference`); overview tab hides
  model, ids and generator in the open demo.
- No migration, no new table.

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | same modules; actions inside the existing `/api/materials` endpoint |
| domain | none | no table; new event types in `case_events` |
| sequence | none (noted) | intake now ends at the card; analysis is a second user step |
| state-case | none | case states unchanged |
| state-evidence | none | evidence unchanged |

## Traceability
| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |
|---|---|---|---|---|
| R1 | card | card blocks, no plan after call 1 | `viewCard`, `openai.ts system` | Production API + browser |
| R2 | analyse + joke | button and joke on the card | `viewCard` | browser |
| R3 | waiting | two poses, reduced motion | `waitEl`, CSS | browser screenshot |
| R4 | talk | sections, no model/ids, two choices | `viewTalk`, `assess` | Production API + browser |
| R5 | clarify once | 200 then 409 | materials handler | Production API |
| R6 | go | phrase + inspection | `goInspect` | browser |
