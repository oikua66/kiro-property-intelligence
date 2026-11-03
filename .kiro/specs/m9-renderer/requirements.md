# M9 Renderer — Requirements

1. Input is a canonical M0 Property Record v0.1 only.
2. Renderer is read-only and MUST NOT mutate canonical facts.
3. Output is deterministic HTML suitable for browser/demo use.
4. Provenance, confidence/completeness and retained conflicts must be visible.
5. Missing data must render safely without inventing values.
6. Renderer must remain independent from Supabase and source adapters.
7. Optional raw JSON view may be enabled for demo/debug evidence.
