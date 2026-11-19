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
- Ownership, portfolio and access data live outside M0; M0 v0.1 stays frozen (v0.3 03, Q4).
- New contracts named by v0.3 — `Account`, `ClientPortfolio`, `AccessGrant`, `MaterialIngestion` (documents separate from photo evidence), `AIAnalysis` record (no raw personal data, no full prompts) — do not exist yet. Each is declared with a version (e.g. v0.1) in the task that first needs it, after the owner decision for its open item (Q8). Tables for them need an approved migration.
