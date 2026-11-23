import { test } from 'node:test';
import assert from 'node:assert/strict';
import { client, startWorld } from '../account/world';

// K-018 defect found on the real page (2026-11-21): two own listings with different areas (68 vs 66 m²) answered
// 422 "not enough information" and nothing could be saved. Now the research is saved, the conflict stays visible.
test('conflicting areas from two listings: research saved, area shown as a conflict, not as a fact', async () => {
  const w = await startWorld();
  const a = client(w);
  try {
    await a.signIn('anna.test@example.org');
    const r = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: [
      { kind: 'text', role: 'listing', text: 'Prodaje se trosoban stan, 68 m2, 4. sprat od 5, Novi Sad.' },
      { kind: 'text', role: 'listing', text: 'Stan, Novi Sad, površina 66 m2.' },
    ] });
    assert.equal(r.status, 201);
    assert.equal(r.json.overview.identity.propertyType, 'apartment');
    assert.ok(r.json.overview.contradictions.some((c: any) => c.field === 'area_m2'), 'conflict kept');
    assert.ok(!r.json.overview.characteristics.some((s: any) => /Living area/.test(s.text)), 'no area claimed as a characteristic');
  } finally { await w.close(); }
});
