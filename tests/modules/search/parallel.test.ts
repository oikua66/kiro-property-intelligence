import assert from 'node:assert/strict';
import test from 'node:test';
import { searchInParallel } from '../../../modules/search';
import type { PropertySearchAdapter } from '../../../modules/search/types';

const goodAdapter: PropertySearchAdapter = {
  id: 'good',
  displayName: 'Good',
  async search(query) {
    return [{
      schema_version: '0.1',
      candidate_id: 'good:1',
      search_run_id: query.searchRunId,
      source_id: 'good',
      source_type: 'fixture',
      source_name: 'Good source',
      source_url: 'https://example.test/1',
      external_listing_id: '1',
      retrieved_at: '2026-11-03T10:00:00.000Z',
      source_language: 'en',
      country_hint: null,
      raw_payload: {},
      media_refs: [],
      contact_hints: [],
      search_match: null,
      search_score: 0.5,
      duplicate_group_id: null,
      duplicate_confidence: null,
      adapter_metadata: {},
      warnings: [],
    }];
  },
};

const badAdapter: PropertySearchAdapter = {
  id: 'bad',
  displayName: 'Bad',
  async search() {
    throw new Error('source unavailable');
  },
};

test('parallel search keeps successful candidates when another adapter fails', async () => {
  const result = await searchInParallel(
    [goodAdapter, badAdapter],
    { searchRunId: 'parallel-1' },
  );

  assert.equal(result.candidates.length, 1);
  assert.equal(result.candidates[0].candidate_id, 'good:1');
  assert.deepEqual(result.failures, [{ adapter: 'bad', error: 'source unavailable' }]);
});

test('Russia is rejected before any source adapter is called', async () => {
  let called = false;
  const adapter: PropertySearchAdapter = {
    id: 'should-not-run',
    displayName: 'Should not run',
    async search() {
      called = true;
      return [];
    },
  };

  await assert.rejects(
    () => searchInParallel([adapter], { searchRunId: 'blocked-ru', country: 'RU' }),
    /Russia is excluded/,
  );
  assert.equal(called, false);
});
