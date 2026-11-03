# Kiro Property Intelligence Platform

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

## P0 flow

`Search → Normalize → Verify → Store → Render`

Kiro Crew coordinates the workflow using specialist agents.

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
