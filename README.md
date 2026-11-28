# Your Little Engineer (repository: kiro-property-intelligence)

> **Documentation index:** [docs/README.md](docs/README.md) · **Handover:** [docs/handover/HANDOVER.md](docs/handover/HANDOVER.md) ·
> **Architecture entry point:** [docs/architecture/README.md](docs/architecture/README.md).
> Architecture in force: **v0.3 rev2** (APPROVED 2026-11-21; rev1 of 2026-11-19 is history), [docs/architecture/v0.3/](docs/architecture/v0.3/MANIFEST.md). v0.2 is archived.
> The sections from "Core principles" down are the original P0 plan of 2026-11-03, kept as history; they do not describe the current product.

Hackathon project for Kiroween 2026. Working category: **Frankenstein**.

## Your Little Engineer (the product)

A friend who knows buildings, for people who buy a flat or a house. The buyer opens the site (no sign-up, five languages: Russian,
Serbian Latin and Cyrillic, English, Hebrew), shows the listing, photos and documents, and gets: a property card, a short honest
talk about doubts and contradictions, three **Kiro Custom Agents** (moisture, energy efficiency, electrical) that run real
calculations through an **MCP** server, automatic translation for talking to the seller, a preliminary report on screen and a final report (HTML and PDF), in six steps:
card, analysis, preparation, inspection (also on the phone), specialists, final report.
It is a preliminary assessment, not an engineering certificate.

- Live: https://property.just2digi.app (open; the button "Try a ready example" needs nothing else). Old alias: https://kiro-property-intelligence.vercel.app.
- Competition release, freeze and tag: [docs/handover/COMPETITION_RELEASE.md](docs/handover/COMPETITION_RELEASE.md).
- Demo script and submission notes: [docs/kiroween/](docs/kiroween/).

### Run it locally
```bash
npm install
npm test                 # typecheck, UML/docs checks and the offline suites (no secrets needed)
npm run dev:demo         # local server; needs the settings of .env.example in .env.k002 (ignored by Git)
```
Production settings (Neon, S3, AI key) live in the Vercel project; none is stored in the repository.

### Kiro Runtime (the three specialist agents)
`services/kiro-runtime/` is a small separate service (Docker) that runs the agents with `kiro-cli` and answers signed requests
from the website. Setup steps for Coolify and the Kiro sign-in: [services/kiro-runtime/README.md](services/kiro-runtime/README.md).
Without it the app works and simply shows no specialists.

### How Kiro is used
`.kiro/agents` (three agents with `postToolUse` hooks), `.kiro/skills` (heat loss, heat transfer, dew point, electrical loads,
photo analysis), `.kiro/steering` (architecture, multilingual, engineer character, UX flow, methodology, change authority),
`.kiro/specs`, `.kiro/hooks`, `powers/little-engineer`, `mcp/engineering-calc` (the MCP server), `.kiroignore`.
Details: [docs/handover/KIRO_USAGE.md](docs/handover/KIRO_USAGE.md); evidence: [docs/kiroween/SUBMISSION-CHECKLIST.md](docs/kiroween/SUBMISSION-CHECKLIST.md).

### Licence and third-party material
Licence: [MIT](LICENSE) for the project's own code and documents (prepared in K-045, applies after the owner's approval). Third-party files keep their own licences: [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) (photo credits, fonts, npm packages; photo `h5.jpg` is CC BY-SA 4.0). Research: [docs/handover/THIRD_PARTY_LICENCES.md](docs/handover/THIRD_PARTY_LICENCES.md). Demo photos: see `fixtures/intake/demo-house/LICENSES.md`
and `fixtures/intake/demo-photos/LICENSES.md`.

A modular AI property intelligence platform that combines property discovery, heterogeneous intake and normalization, persistent Property Memory, field/visual inspection, preliminary assessment, localization, change monitoring, optional preliminary legal screening, and a synthetic cross-border agent cooperation/settlement layer.

## Core principles

- `M0 Property Record v0.1` is the frozen canonical data contract.
- Search and normalization are separate modules.
- Persistent cross-module data must use explicit contracts.
- Optional modules must not break the P0 end-to-end path.
- Kiro is visibly central through steering, specs, hooks, agents/Crew and evidence.
- Legal output is preliminary screening only; no legal advice.
- Inspection output is preliminary observation only; no certified engineering conclusion.
- Settlement in MVP is synthetic only; no real payments, escrow or KYC/AML.
- Russia is explicitly excluded from search adapters, fixtures and demos.

## P0 flow

`Search → Normalize → Verify → Store → Render`

Kiro Crew coordinates the workflow using specialist agents.

## M1 live sources

- **PlusHouse** — public Balkan property REST API, no authentication required.
- **REMAX Europe Listings** — public read-only MCP connector, no authentication required.
- **DIM.RIA** — official Ukraine API adapter planned; API access request is pending.

M1 adapters emit only `SearchCandidateEnvelope v0.1`; they do not write Property Memory directly. Parallel search keeps successful results even if another source fails.

## Local checks

```bash
npm test
npm run demo:m1:live
npm run demo:p0
```

`demo:m1:live` defaults to Croatia / Split and can be changed with `SEARCH_COUNTRY`, `SEARCH_CITY` and `SEARCH_LIMIT` environment variables.

## Planned modules

- M1 Search & Selection
- M2 Intake / Normalization
- M3 Storage / Property Memory
- M4 Language / Localization
- M5 Field Inspection
- M6 Visual Inspection
- M7 Preliminary Property Assessment
- M8 Indicative Cost Estimator
- M9 HTML Renderer
- M10 Watch / Change Detector
- M11 Preliminary Legal Review (parked for MVP)
- M12 Cross-Border Agent Cooperation & Synthetic Settlement (parked/conditional)

See `/docs`, `/contracts` and `/.kiro` for architecture and implementation rules.

## Shared infrastructure record

Canonical Just2Digi identity, secret-reference, runtime and recovery records: [Infrastructure consolidation](https://github.com/oikua66/checkopp-core/tree/main/infra/access-manager/docs/consolidation). No secret values belong in this repository. Live connection status and blockers are recorded there; adapter code alone does not prove an active connection.
