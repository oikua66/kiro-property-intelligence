import assert from 'node:assert/strict';
import test from 'node:test';
import { candidateSelectionScore, selectBestCandidate } from '../../../modules/search/select';
import type { SearchCandidateEnvelope } from '../../../modules/normalizer/types';

function candidate(id: string, raw_payload: Record<string, unknown>, search_score: number | null = null): SearchCandidateEnvelope {
  return {
    schema_version: '0.1',
    candidate_id: id,
    search_run_id: 'select-test',
    source_id: 'fixture',
    source_type: 'fixture',
    source_name: 'Fixture',
    source_url: `https://example.test/${id}`,
    external_listing_id: id,
    retrieved_at: '2026-11-03T10:00:00.000Z',
    source_language: 'en',
    country_hint: 'HR',
    raw_payload,
    media_refs: [],
    contact_hints: [],
    search_match: null,
    search_score,
    duplicate_group_id: null,
    duplicate_confidence: null,
    adapter_metadata: {},
    warnings: [],
  };
}

test('candidate selector prefers more complete source data', () => {
  const sparse = candidate('a', { location: { city: 'Split' } });
  const complete = candidate('b', {
    location: { city: 'Split' },
    property: { area_m2: 80 },
    price: { amount: 200000, currency: 'EUR' },
    description: { original: 'Apartment' },
  });

  assert.ok(candidateSelectionScore(complete) > candidateSelectionScore(sparse));
  assert.equal(selectBestCandidate([sparse, complete])?.candidate_id, 'b');
});

test('candidate selector uses candidate id as deterministic tie-breaker', () => {
  const b = candidate('b', {});
  const a = candidate('a', {});
  assert.equal(selectBestCandidate([b, a])?.candidate_id, 'a');
});
