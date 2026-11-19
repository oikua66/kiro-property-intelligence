# Contract Steering

## Frozen contracts

- M0 Property Record v0.1
- M1 → M2 SearchCandidateEnvelope / Intake contract v0.1

Rules:
- Modules may use private temporary structures internally.
- Persistent data crossing module boundaries must use declared contracts.
- Do not silently add fields to M0.
- Breaking changes require an explicit version increment, e.g. v0.2.
- Preserve provenance, uncertainty and conflicts rather than overwriting contradictory claims.
- Entities named only in the PROPOSED v0.3 package (Account, Portfolio, Organization, permissions, privacy records, report rights) are not contracts. Do not create tables or schemas for them before the owner approves v0.3 and a migration.
