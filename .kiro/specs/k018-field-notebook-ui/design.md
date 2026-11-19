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
