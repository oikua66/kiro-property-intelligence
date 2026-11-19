import { test } from 'node:test';
import assert from 'node:assert/strict';
import { minimizeForAI } from '../../../modules/property-intake/privacy';
import { DEMO_APARTMENT, DEMO_HOUSE } from '../../../fixtures/intake/demo-properties';

test('masks contacts and identifiers (synthetic data)', () => {
  const r = minimizeForAI(
    'Contact owner.test@example.org or +381 64 123 4567, also 064/123-4567. JMBG 0101990710006. ' +
    'IBAN RS35 1050 0812 3123 1231 73. Card 4111 1111 1111 1111. See https://example.org/ad?id=7&phone=1',
  );
  assert.doesNotMatch(r.text, /owner\.test|123 4567|123-4567|0101990710006|1050 0812|4111|phone=1/);
  assert.match(r.text, /https:\/\/example\.org\/ad\?\[query removed\]/);
  assert.deepEqual(r.counts, { email: 1, url_query: 1, iban: 1, card: 1, phone: 2, id_number: 1 });
});

test('keeps property facts: areas, years, prices, floors, plot numbers', () => {
  const t = 'Stan 58 m2, 5. sprat od 5, izgrađen 1978. Cena 89.000 EUR. Price 135,000 EUR. Parcela 1234/5, plot 450 m2, 2 sobe.';
  assert.equal(minimizeForAI(t).text, t);
});

test('prepared samples contain nothing to mask', () => {
  for (const s of [...DEMO_APARTMENT, ...DEMO_HOUSE]) if (s.text) assert.equal(minimizeForAI(s.text).text, s.text, s.id);
});
