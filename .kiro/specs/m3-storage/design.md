# M3 Storage / Property Memory — Design

## Provider
Supabase/Postgres is the initial adapter. It is infrastructure, not the canonical business model.

## Tables
- `properties`: current canonical M0 record as JSONB + schema version.
- `property_sources`: source/provenance records.
- `property_events`: append-only events.
- `property_snapshots`: historical canonical snapshots.
- `property_conflicts`: contradictory source claims and later resolution state.

## Access model
All tables have RLS enabled. No anon/authenticated policies exist in v0.1. Server-side service-role access is used through the M3 adapter.

Atomic create/update operations are provided by `m3_create_property` and `m3_update_property`. Execute permission is revoked from public/anon/authenticated and granted only to `service_role`.

## Adapter boundary
`PropertyMemoryRepository` defines provider-neutral create/get/update/history operations. Upstream modules must depend on this interface, not Supabase internals.

## History model
Every create/update produces a snapshot and event. Source claims and conflicts are appended rather than collapsed into canonical state without provenance.
