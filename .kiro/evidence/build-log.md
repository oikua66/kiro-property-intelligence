# Kiro Build Evidence Log

Use this file to record concrete Kiro usage for the hackathon submission.

## 2026-11-03

- Repository initialized.
- Steering rules added.
- Kiro Crew roles added: Coordinator, Scout, Normalizer, Verifier, Inspector.
- Frozen contracts added for Property Record v0.1 and M1→M2 envelopes.
- P0 end-to-end spec added.
- Hook plan added.
- Dedicated Supabase project created for M3: `zhldbflbddblkqkzcnkc` (`eu-central-1`).
- M3 Property Memory schema applied: `properties`, `property_sources`, `property_events`, `property_snapshots`, `property_conflicts`.
- RLS enabled on all M3 tables; no anon/authenticated policies added for the initial server-only MVP.
- Security advisor warning about mutable function search path fixed.
- Atomic `m3_create_property` and `m3_update_property` RPC functions added and restricted to `service_role`.
- Provider-neutral `PropertyMemoryRepository` interface and Supabase adapter added.
- M3 migrations mirrored into repository.
- M3 Kiro spec added: requirements, design, tasks, acceptance.
- Live smoke verification persisted a demo property and confirmed one snapshot plus one `property.created` event.
- M2 normalizer implemented as a source-neutral module with explicit provenance, missing-field reporting and warnings for unmapped raw data.
- M2→M3 bridge added: `IntakeNormalizationResult` is converted to PropertyRecord v0.1 and persisted only through `PropertyMemoryRepository`.
- Deterministic fixture `demo-futog-001` added for the P0 flow.
- M2 Kiro spec added: requirements, design, tasks, acceptance.
- Live M2→M3 smoke path persisted `candidate:demo-futog-001` and verified 1 snapshot, 1 event and 1 preserved source payload.
- M9 renderer implemented as a read-only deterministic HTML module over canonical M0 records.
- Renderer surfaces location/property/price/description, features, risks, observations, recommendations, source provenance and retained conflicts.
- Renderer HTML-escapes all data and remains independent from Supabase/source adapters.
- M9 Kiro spec added: requirements, design, tasks, acceptance.
- P0 demo entry point added: fixture → normalize → persist → read back → render HTML.
- TypeScript/tsx project wiring added with `npm run demo:p0` and `npm run smoke`.
