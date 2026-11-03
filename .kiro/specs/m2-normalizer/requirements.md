# M2 Normalizer — Requirements v0.1

## Purpose
Convert a SearchCandidateEnvelope v0.1 or equivalent intake into an IntakeNormalizationResult v0.1 without inventing unsupported property facts.

## Requirements
1. M2 consumes a declared input contract and never performs broad property discovery.
2. Canonical fields are emitted only when supported by the candidate/raw input.
3. Every mapped value produces source provenance.
4. Unmapped raw fields are retained only in the M3 source payload and reported as warnings.
5. Missing canonical fields remain missing/null; they are never guessed.
6. Conflicts are explicit and must never be silently overwritten.
7. The M2→M3 bridge must construct a schema-compatible PropertyRecord v0.1.
8. M3 persistence must preserve the original raw source payload.
9. The module must be deterministic for fixture input.
