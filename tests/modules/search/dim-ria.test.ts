import assert from 'node:assert/strict';
import test from 'node:test';
import { DimRiaSearchAdapter } from '../../../modules/search/dim-ria';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

test('DIM.RIA adapter resolves Kyiv, searches and maps listing detail', async () => {
  const urls: URL[] = [];
  const fetchMock: typeof fetch = async (input) => {
    const url = new URL(String(input));
    urls.push(url);

    if (url.pathname === '/dom/states') {
      return jsonResponse([{ stateID: 10, name: 'Київська', region_name: 'Київ' }]);
    }
    if (url.pathname === '/dom/cities/10') {
      return jsonResponse([{ cityID: 10, stateID: 10, name: 'Київ', eng: 'kiev' }]);
    }
    if (url.pathname === '/dom/search') {
      return jsonResponse({ items: [123456], count: 1 });
    }
    if (url.pathname === '/dom/info/123456') {
      return jsonResponse({
        realty_id: 123456,
        beautiful_url: 'realty-prodaja-kvartira-kiev-test-123456.html',
        city_name_uk: 'Київ',
        state_name: 'Київська',
        district_name: 'Шевченківський',
        street_name: 'Хрещатик',
        building_number_str: '1',
        price_total: 125000,
        currency_type: '$',
        total_square_meters: 72,
        rooms_count: 3,
        floor: 5,
        floors_count: 9,
        realty_type_name: 'Квартира',
        advert_type_name: 'продажа',
        description_uk: 'Тестове оголошення',
        inspected: 1,
        photos: {
          '1': { id: 1, file: 'dom/photo/1/1/1/1.jpg' },
        },
        user: { name: 'Іван' },
      });
    }
    throw new Error(`Unexpected URL ${url}`);
  };

  const adapter = new DimRiaSearchAdapter({ apiKey: 'secret-test-key', fetchImpl: fetchMock });
  const results = await adapter.search({
    searchRunId: 'ria-test-1',
    country: 'Ukraine',
    city: 'Київ',
    offerType: 'Sale',
    listingType: 'Residential',
    minPrice: 100000,
    maxPrice: 150000,
    minRooms: 2,
    limit: 1,
  });

  assert.equal(results.length, 1);
  const candidate = results[0];
  assert.equal(candidate.candidate_id, 'dim-ria:123456');
  assert.equal(candidate.source_name, 'DIM.RIA');
  assert.equal(candidate.external_listing_id, '123456');
  assert.equal(candidate.source_url, 'https://dom.ria.com/uk/realty-prodaja-kvartira-kiev-test-123456.html');
  assert.equal((candidate.raw_payload.location as Record<string, unknown>).city, 'Київ');
  assert.equal((candidate.raw_payload.price as Record<string, unknown>).amount, 125000);
  assert.equal((candidate.raw_payload.property as Record<string, unknown>).area_m2, 72);
  assert.equal(candidate.media_refs.length, 1);
  assert.equal(candidate.media_refs[0].url, 'https://cdn.riastatic.com/photos/dom/photo/1/1/1/1xl.jpg');

  const searchUrl = urls.find((url) => url.pathname === '/dom/search');
  assert.ok(searchUrl);
  assert.equal(searchUrl.searchParams.get('category'), '1');
  assert.equal(searchUrl.searchParams.get('realty_type'), '2');
  assert.equal(searchUrl.searchParams.get('operation_type'), '1');
  assert.equal(searchUrl.searchParams.get('state_id'), '10');
  assert.equal(searchUrl.searchParams.get('city_id'), '10');
  assert.equal(searchUrl.searchParams.get('characteristic[234][from]'), '100000');
  assert.equal(searchUrl.searchParams.get('characteristic[234][to]'), '150000');
  assert.equal(searchUrl.searchParams.get('api_key'), 'secret-test-key');
});

test('DIM.RIA adapter ignores non-Ukraine searches without consuming API calls', async () => {
  let calls = 0;
  const fetchMock: typeof fetch = async () => {
    calls += 1;
    return jsonResponse([]);
  };
  const adapter = new DimRiaSearchAdapter({ apiKey: 'secret-test-key', fetchImpl: fetchMock });
  const results = await adapter.search({
    searchRunId: 'ria-test-non-ua',
    country: 'Croatia',
    city: 'Split',
    offerType: 'Sale',
    listingType: 'Residential',
  });
  assert.deepEqual(results, []);
  assert.equal(calls, 0);
});
