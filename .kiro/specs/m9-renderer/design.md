# M9 Renderer — Design

## Boundary
M9 consumes only a canonical `PropertyRecord v0.1` and produces presentation output. It has no write path to M3 and no knowledge of source-specific payload formats.

## Implementation
- `modules/renderer/types.ts` — renderer boundary types.
- `modules/renderer/html.ts` — deterministic HTML renderer.
- `modules/renderer/index.ts` — public module exports.

## Rendering rules
- Escape all values before placing them in HTML.
- Render known M0 sections only.
- Show missing arrays as `No data` rather than inventing defaults.
- Surface source/provenance count, conflicts, confidence and completeness.
- Keep a debug-only raw JSON section behind `includeRawJson`.

## P0 use
`M2 normalization → M3 persistence → M3 get(record) → M9 render(record)`.
