# M3 Storage / Property Memory — Requirements

## Goal
Persist the canonical M0 Property Record without redefining the business schema.

## Requirements

1. Store one current canonical Property Record per internal property object.
2. Preserve `schema_version` alongside the stored record.
3. Retain source/provenance records separately from canonical facts.
4. Retain contradictory claims explicitly; never silently overwrite conflicts.
5. Preserve historical snapshots of canonical Property Record state.
6. Emit append-only property events for create/update operations.
7. Expose a provider-neutral repository interface to upstream modules.
8. Keep provider credentials server-side only.
9. Prevent anonymous/authenticated direct table access in the initial MVP.
10. Support deterministic fixture/demo execution without relying on live listing sources.
