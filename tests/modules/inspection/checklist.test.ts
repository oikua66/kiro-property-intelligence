import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateInspectionChecklist } from '../../../modules/inspection';

test('apartment adds apartment-specific items with clean inspection state', () => {
  const result = generateInspectionChecklist({ property_id:'sample-1', property:{ type:'Квартира' } }, '2026-11-04T00:00:00Z');
  assert.equal(result.propertyType,'apartment');
  assert.equal(result.items.some(x=>x.id==='balcony'),true);
  assert.equal(result.items.some(x=>x.id==='site'),false);
  assert.equal(result.items.every(x=>x.status==='unchecked' && x.comment===''),true);
  assert.equal(new Set(result.items.map(x=>x.id)).size,result.items.length);
});
test('house has house-specific checklist; unknown type remains safe', () => {
  assert.equal(generateInspectionChecklist({property:{type:'House'}}).items.some(x=>x.id==='roof'),true);
  const unknown = generateInspectionChecklist({property:{}});
  assert.equal(unknown.propertyType,'general');
  assert.equal(unknown.items.some(x=>x.id==='roof'),false);
  assert.match(unknown.disclaimer,/Не является/);
});
