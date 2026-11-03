import assert from 'node:assert/strict';
import test from 'node:test';
import { PlusHouseSearchAdapter } from '../../../modules/search/plushouse';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('PlusHouse adapter maps public REST results into frozen SearchCandidateEnvelope', async () => {
  const requests: string[] = [];
  const fetchMock: typeof fetch = async (input) => {
    requests.push(String(input));
    return jsonResponse({
      listings: [
        {
          id: 'ph-123',
          country: 'HR',
          city: 'Split',
          category: 'Residential',
          listingType: 'Sale',
          price: 210000,
          currency: 'EUR',
          area: 74,
          rooms: 3,
          bedrooms: 2,
          title: 'Apartment near the sea',
          description: 'Public fixture listing',
          images: ['https://img.example/ph-123.jpg'],
          url: 'https://plushouse.eu/listing/ph-123',
        },
      ],
    });
  };

  const adapter = new PlusHouseSearchAdapter(fetchMock);
  const results = await adapter.search({
    searchRunId: 'run-plus-1',
    country: 'HR',
    city: 'Split',
    offerType: 'Sale',
    listingType: 'Residential',
    maxPrice: 250000,
    minBedrooms: 2,
    limit: 5,
  });

  assert.equal(results.length, 1);
  const candidate = results[0];
  assert.equal(candidate.candidate_id, 'plushouse:ph-123');
  assert.equal(candidate.search_run_id, 'run-plus-1');
  assert.equal(candidate.source_name, 'PlusHouse');
  assert.equal(candidate.external_listing_id, 'ph-123');
  assert.equal((candidate.raw_payload.location as Record<string, unknown>).country, 'HR');
  assert.equal((candidate.raw_payload.price as Record<string, unknown>).amount, 210000);
  assert.equal((candidate.raw_payload.property as Record<string, unknown>).area_m2, 74);
  assert.equal(candidate.media_refs.length, 1);

  const calledUrl = new URL(requests[0]);
  assert.equal(calledUrl.pathname, '/api/listings');
  assert.equal(calledUrl.searchParams.get('country'), 'HR');
  assert.equal(calledUrl.searchParams.get('city'), 'Split');
  assert.equal(calledUrl.searchParams.get('maxPrice'), '250000');
  assert.equal(calledUrl.searchParams.get('bedrooms'), '2');
  assert.equal(calledUrl.searchParams.get('limit'), '5');
});

test('PlusHouse adapter surfaces upstream HTTP errors', async () => {
  const fetchMock: typeof fetch = async () => jsonResponse({ error: 'rate limited' }, 429);
  const adapter = new PlusHouseSearchAdapter(fetchMock);

  await assert.rejects(
    () => adapter.search({ searchRunId: 'run-plus-error' }),
    /PlusHouse search failed: HTTP 429/,
  );
});
