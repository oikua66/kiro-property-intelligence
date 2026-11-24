# K-022 — design

Agent-written. Base SHA `a631905` (`main`).

## MANDATORY — DOCUMENT CONFORMITY GATE
| Requirement | Document / section | Action | Result |
|---|---|---|---|
| Landing text, language line | MASTER 2026-11-24 §1–2 | dictionary texts in RU/SR/EN/HE | OK |
| Systemic localization | MASTER §3; multilingual steering | `localize.ts` language guard after card, talk, plan, report calls | OK |
| Demo house | MASTER §4; v0.3 Q1 (prepared materials via normal intake) | `sample: 'demo'` through the normal intake; licensed photos | OK |
| Real Kiro Custom Agents | MASTER §5; v0.3 03 «application runtime does not depend on Kiro»; change-authority steering | agents, MCP and skills in the repository; Production runtime only after owner decision | CONFLICT → proposal to MASTER (not implemented in Production) |
| Kiro features | MASTER §6 | steering, skills, MCP, hooks, spec, Power | OK |

## UML impact
| Diagram | Impact | Reason |
|---|---|---|
| component | none | no new runtime component in Production; MCP server and agents are development-side Kiro artefacts |
| domain | none | no table |
| sequence | none | intake unchanged; language guard is inside the AI adapter |
| state-case | none | unchanged |
| state-evidence | none | unchanged |

## Traceability
| Ref | Requirement (document §) | Acceptance criterion | Code component | Published check |
|---|---|---|---|---|
| R1/R2 | landing (MASTER §1–2) | new texts on the landing in 4 UI languages | `viewLanding`, `TL` | Production page |
| R3 | localization (MASTER §3) | wrong-language texts translated after the call | `modules/property-intake/localize.ts` | Production demo card |
| R4 | demo house (MASTER §4) | «Попробовать на готовом примере» → house card with photos | `fixtures/intake/demo-house.ts`, pipeline | Production demo run |
| R5 | specialists (MASTER §5) | agents run in Kiro with the MCP tools | `.kiro/agents/*` | blocked: kiro-cli not logged in here |
