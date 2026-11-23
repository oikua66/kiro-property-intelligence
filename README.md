# Kiro Property Intelligence Platform

> **Documentation entry point:** [docs/architecture/README.md](docs/architecture/README.md).
> Architecture in force: **v0.3 rev2** (APPROVED 2026-11-21; rev1 of 2026-11-19 is history), [docs/architecture/v0.3/](docs/architecture/v0.3/MANIFEST.md). v0.2 is archived.
> The text below is the original P0 plan from 2026-11-03 and does not describe the current product; it will be rewritten before submission.

Hackathon project for Kiroween 2026. Working category: **Frankenstein**.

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
