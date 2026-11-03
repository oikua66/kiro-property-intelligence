# M9 Renderer — Acceptance

M9 v0.1 is accepted when:

1. A valid M0 Property Record renders to a standalone HTML document.
2. Rendering does not require Supabase or any source adapter.
3. HTML escapes user/source-provided values.
4. Missing fields do not crash rendering and do not produce invented facts.
5. Provenance/source information and `data_quality.conflicts` are visible.
6. Renderer performs no persistence writes.
7. The P0 demo can render a record read back from M3.
