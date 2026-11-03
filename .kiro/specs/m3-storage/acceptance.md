# M3 Storage / Property Memory — Acceptance

M3 v0.1 is accepted when all of the following are true:

- A schema-valid M0 Property Record can be persisted and read back unchanged at the storage boundary.
- Create/update operations generate history snapshots and property events.
- Source/provenance records are stored separately from canonical facts.
- Conflicting claims can coexist without silent overwrite.
- Upstream code uses `PropertyMemoryRepository`, not provider-specific database calls.
- Anonymous/authenticated direct table access is blocked by RLS in the initial MVP.
- Service-role-only atomic RPC functions are used for create/update mutations.
- No service-role secret is committed to the repository.
- Supabase security advisor shows no warning-level M3 issue; informational `RLS Enabled No Policy` findings are expected until user auth is deliberately designed.
