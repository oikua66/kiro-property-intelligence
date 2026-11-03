import assert from 'node:assert/strict';
import test from 'node:test';
import { RemaxEuropeSearchAdapter } from '../../../modules/search/remax-europe';
import type { McpToolCaller } from '../../../modules/search/types';

test('REMAX Europe adapter maps MCP output into frozen SearchCandidateEnvelope', async () => {
  const calls: { name: string; args: Record<string, unknown> }[] = [];
  const mcp: McpToolCaller = {
    async callTool(name, args) {
      calls.push({ name, args });
      return {
        structuredContent: {
          listings: [
            {
              id: 445566,
              country: 'Italy',
              city: 'Como',
              price: 390000,
              currency: 'EUR',
              size: 96,
              rooms: 4,
              bedrooms: 2,
              bathrooms: 2,
              listingType: 'Residential',
              offerType: 'Sale',
              title: 'Apartment in Como',
              description: 'Public REMAX fixture listing',
              url: 'https://www.remax.eu/en/listings/445566',
              images: ['https://img.example/remax-445566.jpg'],
            },
          ],
        },
      };
    },
  };

  const adapter = new RemaxEuropeSearchAdapter(mcp);
  const results = await adapter.search({
    searchRunId: 'run-remax-1',
    country: 'Italy',
    city: 'Como',
    offerType: 'Sale',
    listingType: 'Residential',
    minPrice: 200000,
    maxPrice: 500000,
    minRooms: 3,
    language: 'en',
    limit: 10,
  });

  assert.equal(calls.length, 1);
  assert.equal(calls[0].name, 'search_listings');
  assert.equal(calls[0].args.country, 'Italy');
  assert.equal(calls[0].args.city, 'Como');
  assert.equal(calls[0].args.priceMin, 200000);
  assert.equal(calls[0].args.priceMax, 500000);
  assert.equal(calls[0].args.limit, 10);

  assert.equal(results.length, 1);
  const candidate = results[0];
  assert.equal(candidate.candidate_id, 'remax-europe:445566');
  assert.equal(candidate.search_run_id, 'run-remax-1');
  assert.equal(candidate.source_name, 'REMAX Europe Listings');
  assert.equal(candidate.external_listing_id, '445566');
  assert.equal((candidate.raw_payload.location as Record<string, unknown>).country, 'Italy');
  assert.equal((candidate.raw_payload.price as Record<string, unknown>).amount, 390000);
  assert.equal((candidate.raw_payload.property as Record<string, unknown>).area_m2, 96);
  assert.equal(candidate.media_refs.length, 1);
});

test('REMAX Europe adapter accepts MCP text content containing JSON', async () => {
  const mcp: McpToolCaller = {
    async callTool() {
      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({
              results: [{ id: 7, country: 'Spain', city: 'Valencia', price: 250000 }],
            }),
          },
        ],
      };
    },
  };

  const adapter = new RemaxEuropeSearchAdapter(mcp);
  const results = await adapter.search({ searchRunId: 'run-remax-text', country: 'Spain' });
  assert.equal(results.length, 1);
  assert.equal(results[0].candidate_id, 'remax-europe:7');
  assert.equal(results[0].source_id, 'remax-europe');
});
