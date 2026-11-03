# M1 Search & Selection — Requirements

## Goal
Provide source-neutral property discovery that returns `SearchCandidateEnvelope v0.1` objects and never writes directly to Property Memory.

## P0 sources
1. PlusHouse public REST API — no authentication.
2. REMAX Europe Listings public MCP connector — no authentication.
3. DIM.RIA — pending API access; adapter will be added only after credentials are approved.

## Requirements
- Each source is isolated behind `PropertySearchAdapter`.
- Search results cross the M1→M2 boundary only as `SearchCandidateEnvelope v0.1`.
- Preserve source URL, external listing ID, raw source payload, media refs, contact hints and adapter metadata.
- Search values are hints until M2 validates them.
- Multiple adapters may run concurrently; one adapter failure must not discard successful results from another.
- M1 must not persist canonical Property Records.
- Do not scrape when a source provides an official/public API or connector.
- Russia is excluded from project adapters, fixtures and demo scenarios.
