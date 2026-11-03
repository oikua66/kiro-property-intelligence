# M1 Search & Selection — Acceptance

M1 v0.1 is acceptable when:

1. At least two independent source adapters exist behind the same interface.
2. Each adapter produces schema-compatible `SearchCandidateEnvelope v0.1` output.
3. Source provenance and raw payloads are retained.
4. Multiple adapters can run concurrently.
5. One failed source returns a recorded failure while successful source results remain available.
6. M1 does not write directly to M3.
7. No source-specific persistent property model is introduced.
8. Live source evidence is recorded once runtime network access is available.
9. DIM.RIA remains disabled until approved API credentials are supplied.
10. No Russian source, fixture or demo path is included.
