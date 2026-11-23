# Architecture v0.1

> Status (2026-11-18): this is the original P0 plan, kept for history. The current implemented architecture is in
> [architecture/uml/README.md](architecture/uml/README.md); the workflow is in [architecture/DEVELOPMENT_PIPELINE.md](architecture/DEVELOPMENT_PIPELINE.md).

The platform is a modular monorepo with a frozen canonical Property Record contract.

## Flow

Sources → M1 Search → M2 Normalizer → M0 Property Record → M3 Property Memory → optional modules → M9 Renderer

Kiro Crew orchestrates the workflow using Coordinator, Scout, Normalizer, Verifier and Inspector agents.

## Priority

P0: M0, M1, M2, M3, M9.
P1: M5, M6.
P2: M4, M7, M8, M10.
Parked/conditional: M11, M12.

## Frankenstein positioning

The project intentionally stitches together capabilities normally handled by separate products and professions: search, data normalization, persistent object memory, field inspection, visual observations, preliminary technical/legal screening, localization, change monitoring, presentation and cross-border agent cooperation.
