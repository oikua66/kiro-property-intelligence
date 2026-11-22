// K-018 (D10, D11): source classes public / private / mixed, protected copies, ai_allowed, address for AI.
// Offline: pg-mem, real handlers, in-memory storage, FAKE OpenAI endpoint (captures what would be sent). No real AI.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { client, startWorld } from '../account/world';
import { fakeAI } from '../property-intake/fake-ai';
import { protectText, withholdAddress } from '../../../modules/property-intake/privacy';

const LISTING = 'Prodaje se trosoban stan 68 m2, 4. sprat od 5, ul. Bulevar oslobođenja 12, Novi Sad. Centralno grejanje, lift. Godina izgradnje 1985. '
  + 'Cena 129000 EUR. Agencija Kvadrat d.o.o., tel 021/123-4567, info@kvadrat-test.rs. Vlasnik: Petar Petrović, 064/555-1234.';
const REGISTER = 'Izvod iz lista nepokretnosti (test). Vlasnik: Marko Marković, JMBG 0101990710123, datum rođenja: 01.01.1990. '
  + 'Broj lične karte: 012345678. Stan, Novi Sad, površina 66 m2, upisano.';
const PRIVATE_NOTE = 'Moja beleška: razgovarala sa komšinicom Jelenom, kaže da je bilo curenja 2021. Stan 66 m2.';

test('protectText: public keeps property facts and agency contacts, masks private persons; mixed masks persons; private blocked', () => {
  const p = protectText(LISTING, 'public');
  for (const keep of ['68 m2', 'Bulevar oslobođenja 12', 'Novi Sad', '129000 EUR', 'Agencija Kvadrat', '021/123-4567', 'info@kvadrat-test.rs']) assert.ok(p.text.includes(keep), keep);
  assert.ok(!p.text.includes('Petar Petrović') && !p.text.includes('064/555-1234'), 'private owner masked');
  assert.equal(p.aiAllowed, true);
  const m = protectText(REGISTER, 'mixed');
  for (const gone of ['Marko Marković', '0101990710123', '01.01.1990', '012345678']) assert.ok(!m.text.includes(gone), gone);
  for (const keep of ['Novi Sad', '66 m2', 'upisano']) assert.ok(m.text.includes(keep), keep);
  assert.equal(m.aiAllowed, true);
  const v = protectText(PRIVATE_NOTE, 'private');
  assert.equal(v.aiAllowed, false); assert.equal(v.pdStatus, 'blocked'); assert.deepEqual(v.reasons, ['private_material']);
  assert.ok(protectText('Prodavac kaže da je krov menjan 2009.', 'mixed').text.includes('kaže da je krov'), 'no colon: free text not masked');
  assert.equal(protectText('Vlasnik: petar nešto', 'mixed').pdStatus, 'findings', 'form value masked whatever the case');
  const w = withholdAddress(LISTING);
  assert.ok(!w.text.includes('Bulevar oslobođenja 12') && w.text.includes('Novi Sad') && w.withheld === 1);
});

test('materials: class per material, protected copy in private storage, AI gets only allowed copies without the street address', async () => {
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch });
  try {
    const a = client(w);
    await a.signIn('owner.test@example.org');
    const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(200, 1)]).toString('base64');
    const r = await a.call('POST', '/api/materials?action=analyze', { lang: 'en', materials: [
      { kind: 'text', role: 'listing', label: 'Listing', text: LISTING },
      { kind: 'text', role: 'official', label: 'Register extract', text: REGISTER },
      { kind: 'text', role: 'seller', label: 'My note', text: PRIVATE_NOTE, private: true },
      { kind: 'file', role: 'listing', name: 'facade.png', content_base64: png },
      { kind: 'url', url: 'https://listing.example.invalid/stan-68' },
    ] });
    assert.equal(r.status, 201, r.text);
    const rows = (await w.pool.query('select source_id, label, kind, source_class, pd_status, ai_allowed, sent_to_ai from case_materials where case_id = $1 order by label', [r.json.caseId])).rows;
    const by = (l: string) => rows.find((x) => x.label === l)!;
    assert.equal(by('Listing').source_class, 'public'); assert.equal(by('Listing').ai_allowed, true); assert.equal(by('Listing').sent_to_ai, true);
    assert.equal(by('Register extract').source_class, 'mixed'); assert.equal(by('Register extract').ai_allowed, true);
    assert.equal(by('My note').source_class, 'private'); assert.equal(by('My note').ai_allowed, false); assert.equal(by('My note').sent_to_ai, false);
    assert.equal(by('facade.png').source_class, 'public'); assert.equal(by('facade.png').ai_allowed, true); // v0.3 rev2 (R6): photos are not private by kind
    // what the (fake) AI received
    assert.equal(ai.calls.length, 1);
    const sent = JSON.stringify(ai.calls[0].body);
    for (const gone of ['Petar Petrović', '064/555-1234', 'Marko Marković', '0101990710123', 'komšinicom Jelenom', 'Bulevar oslobođenja 12']) assert.ok(!sent.includes(gone), `not sent: ${gone}`);
    for (const keep of ['68 m2', 'Novi Sad', '129000 EUR', 'Agencija Kvadrat']) assert.ok(sent.includes(keep), `sent: ${keep}`);
    assert.equal(r.json.analysis.addressForAI, 'withheld');
    assert.ok(r.json.analysis.notSent.some((n: any) => n.sourceId === r.json.analysis.protection.find((p: any) => p.sourceClass === 'private' && p.reasons.includes('private_material')).sourceId));
    // protected copies: metadata in Neon, text in private storage; the copy has no masked personal data
    const d = (await w.pool.query('select m.label, d.storage_key, d.ai_allowed, d.detectors from material_derivatives d join case_materials m on m.id = d.material_id where m.case_id = $1', [r.json.caseId])).rows;
    assert.equal(d.length, 3, 'three text materials have a protected copy');
    const reg = d.find((x) => x.label === 'Register extract')!;
    assert.match(reg.storage_key, /^cases\/[0-9a-f-]{36}\/derived\/[0-9a-f-]{36}\/masked_text-mask-v0\.2\.txt$/);
    const copy = w.storage.objects.get(reg.storage_key)!.bytes.toString('utf8');
    assert.ok(copy.includes('[person name removed]') && copy.includes('66 m2') && !copy.includes('Marković'));
    assert.ok(!JSON.stringify(d.map((x) => x.detectors)).includes('Marković'), 'detectors: counts only');
    // the stored overview keeps the property facts of the public listing (address too: research data)
    const ov = (await a.call('GET', `/api/case?id=${r.json.caseId}&action=overview`)).json;
    const listingRec = ov.sources.find((s: any) => s.label === 'Listing');
    assert.ok(String(listingRec.original).includes('Bulevar oslobođenja 12'), 'address kept as research data');
  } finally { await w.close(); }
});

test('D11: exact address goes to the AI only when the user marks it as needed; nothing allowed → rules, said openly', async () => {
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch });
  try {
    const a = client(w);
    await a.signIn('owner2.test@example.org');
    const r = await a.call('POST', '/api/materials?action=analyze', { exact_address_for_ai: true, materials: [{ kind: 'text', role: 'listing', text: LISTING }] });
    assert.equal(r.status, 201);
    assert.ok(JSON.stringify(ai.calls[0].body).includes('Bulevar oslobođenja 12'));
    assert.equal(r.json.analysis.addressForAI, 'exact');
    const only = await a.call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'text', role: 'listing', text: 'Kuća 120 m2, plac 500 m2, Kragujevac. ' + PRIVATE_NOTE, private: true }] });
    assert.equal(only.status, 201);
    assert.equal(only.json.analysis.aiStatus, 'blocked_privacy');
    assert.equal(only.json.analysis.kind, 'deterministic');
    assert.equal(ai.calls.length, 1, 'no second AI call');
  } finally { await w.close(); }
});
