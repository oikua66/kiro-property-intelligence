import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPropertyRecord, parseProfile } from '../../../modules/inspection-case/profile';
import { withVerifiedTls } from '../../../modules/storage/neon';
import { ValidationError } from '../../../modules/inspection-case/types';

const fx = JSON.parse(readFileSync('fixtures/cases/serbia-house-160.json', 'utf8'));
export const profile = {
  country: 'Serbia', city: 'Kragujevac', type: 'house', floors: 2, area_m2: 160, plot_m2: 450, year_built_claimed: 1998, rooms: 6, heating: 'gas boiler',
};

test('profile validation accepts the Serbian house and rejects bad input', () => {
  assert.equal(parseProfile(profile).area_m2, 160);
  assert.throws(() => parseProfile({ ...profile, area_m2: -1 }), ValidationError);
  assert.throws(() => parseProfile({ ...profile, floors: 1.5 }), ValidationError);
  assert.throws(() => parseProfile({ ...profile, hack: 1 }), ValidationError);
  assert.throws(() => parseProfile({ country: 'Serbia' }), ValidationError);
  assert.deepEqual(parseProfile({ area_m2: 142 }, true), { area_m2: 142 });
});

test('built M0 record uses only declared top-level M0 v0.1 keys', () => {
  const schema = JSON.parse(readFileSync('contracts/property-record.schema.json', 'utf8'));
  const rec = buildPropertyRecord('c1', parseProfile(profile));
  for (const k of Object.keys(rec)) assert.ok(k in schema.properties, `unknown M0 key ${k}`);
  for (const k of schema.required) assert.ok(k in rec, `missing ${k}`);
  assert.equal(rec.schema_version, '0.1');
  assert.equal((rec.property as any).area_m2, fx.record.property.area_m2);
});

test('TLS is pinned to verify-full and never disabled', () => {
  for (const q of ['sslmode=require', 'sslmode=disable', '', 'sslmode=prefer&uselibpqcompat=true']) {
    const out = new URL(withVerifiedTls(`postgresql://u:p@h.example/db?${q}`));
    assert.equal(out.searchParams.get('sslmode'), 'verify-full');
  }
});
