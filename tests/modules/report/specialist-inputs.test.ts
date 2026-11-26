// K-032: missing data is normal; nothing is calculated from half the data; the view keeps the engineer's preliminary findings.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fieldsFor, normalizeValues, purposeFor } from '../../../modules/specialists/inputs';
import { toView } from '../../../modules/specialists';

test('required fields are marked and enforced; units and purpose are given in every language', () => {
  for (const l of ['ru', 'sr', 'en', 'he']) {
    const f = fieldsFor('moisture', l);
    assert.deepEqual(f.filter((x) => x.required).map((x) => x.key), ['air_t', 'rh', 'wall_t']);
    assert.equal(f.find((x) => x.key === 'rh')!.unit, '%');
    assert.ok(purposeFor('electrical', l).length > 40);
  }
  assert.throws(() => normalizeValues('moisture', { air_t: 18 }), /missing: rh, wall_t/);
  assert.deepEqual(normalizeValues('moisture', { air_t: '18', rh: '70,5', wall_t: 12 }), { air_t: 18, rh: 70.5, wall_t: 12 });
  assert.throws(() => normalizeValues('electrical', { phases: '3', voltage: 400 }), /missing: breaker_a/);
});

test('without a calculation the view keeps findings, missing data, seller questions and on-site checks', () => {
  const v = toView({ summary: 'S', findings: [{ text: 'Ground floor: damp risk', status: 'inferred' }], needs: ['Wall temperature (°C)'], seller_questions: ['Any leaks?'], check_on_site: ['Moisture meter on the lower walls'] });
  assert.equal(v.keyResult, undefined);
  assert.deepEqual(v.findings, ['Ground floor: damp risk']);
  assert.deepEqual(v.needs, ['Wall temperature (°C)']); assert.deepEqual(v.sellerQuestions, ['Any leaks?']); assert.deepEqual(v.checkOnSite, ['Moisture meter on the lower walls']);
});
