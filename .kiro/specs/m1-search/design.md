# M1 Search & Selection — Design

## Public interface
`PropertySearchAdapter.search(query) -> Promise<SearchCandidateEnvelope[]>`

`searchInParallel(adapters, query)` runs independent Scout/source work concurrently and returns both successful candidates and per-adapter failures.

## PlusHouse
- Transport: public REST.
- Base URL: `https://plushouse.eu`.
- Search endpoint: `GET /api/listings`.
- Public read endpoints require no authentication.
- Supported documented filters include country, city, category, listingType, minPrice, maxPrice and bedrooms.
- Collection limit: up to 60 listings.
- M1 stores the provider response inside `raw_payload.source_raw` while also deriving canonical search hints for M2.

## REMAX Europe Listings
- Transport: public read-only MCP connector.
- Endpoint: `https://listings.remax.eu/mcp`.
- Authentication: none.
- Tools: `search_listings`, `get_listing_detail`.
- Search returns up to 100 active listings and supports country/city, Sale/Rental, Residential/Commercial, price/size ranges and room constraints.
- The adapter depends on an injected `McpToolCaller`, keeping MCP transport details outside M1 business logic.

## DIM.RIA
Status: pending API access. Do not fake an adapter or store credentials in the repository. When access arrives, add an official API adapter behind the same interface.

## Boundary rule
M1 never decides canonical truth. It preserves source payload/provenance and emits hints. M2 is responsible for normalization, conflict handling and mapping to M0.
