# P0 End-to-End Requirements

The first working slice must demonstrate:

1. Search criteria or deterministic fixture input.
2. One or more SearchCandidateEnvelope objects.
3. Deterministic selection of one candidate for the single-property P0 path.
4. M2 normalization into an M0-compatible patch/result.
5. Verification of conflicts/missing data.
6. Persistent storage through M3.
7. Read-back of the persisted canonical Property Record.
8. HTML rendering through M9.
9. The path must remain functional while optional modules are added.

Two execution modes are required:

- deterministic fixture mode for reliable offline demos;
- live-source mode using available M1 adapters, with per-source failure isolation and no fake success claims when external providers are unavailable.

Live P0 must use a unique Property Record id per run so repeated demo runs do not collide with an earlier candidate record.

Kiro Crew must be visibly involved in orchestration and leave evidence under `/.kiro/evidence`.
