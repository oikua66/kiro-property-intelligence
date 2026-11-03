# M2 Normalizer — Design v0.1

Flow:

`SearchCandidateEnvelope → normalizeCandidate() → IntakeNormalizationResult → buildPropertyRecord() → persistNormalizationResult() → M3`

The normalizer is source-neutral. Source adapters may pre-shape raw data, but M2 owns the mapping into canonical fields. The bridge does not change M0: it fills the existing PropertyRecord v0.1 structure and stores provenance, missing fields, warnings and conflicts under `data_quality`.

M3 remains replaceable behind `PropertyMemoryRepository`; M2 imports only the repository interface and storage input types.
