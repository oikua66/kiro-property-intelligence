import { test } from 'node:test';
import assert from 'node:assert/strict';
import PDFDocument from 'pdfkit';
import { client, startWorld } from '../account/world';
import { fakeAI } from '../property-intake/fake-ai';
import { createPglitePool } from '../../db/pglite-pool';
import { actAsAccount, rlsPool, rlsRequestScope } from '../../../modules/storage/rls';

// K-018 implementation, point 6: the full user flow on the user's OWN materials (no prepared sample), offline.
// Where it runs: PGlite (Postgres 16 in memory, all migrations) + real handlers + fake Neon Auth OTP endpoints + in-memory object store + FAKE OpenAI endpoint.
// Not live: no Neon, no Neon Auth, no OVH S3, no real AI. All personal data below is synthetic.
const pdf = (lines: string[]) => new Promise<string>((res) => {
  const d = new PDFDocument(); const c: Buffer[] = [];
  d.on('data', (x) => c.push(x)); d.on('end', () => res(Buffer.concat(c).toString('base64')));
  d.font('Helvetica'); for (const l of lines) d.text(l); d.end();
});
const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(3000, 7)]).toString('base64');

// The fake AI recognises the type only from "stan" or "family house", so the synthetic listing is bilingual.
const LISTING = 'Detached two-storey family house for sale. Prodaje se kuća u Novom Sadu, Bulevar oslobođenja 12. Površina 140 m2, plac 420 m2, dve etaže, izgrađena 2004. '
  + 'Grejanje na gas. Agencija Kvadrat Test, tel. +381 21 555 0101. Vlasnik: Petar Testović, +381 64 765 4321.';
const SELLER = 'Poruka prodavca: krov je menjan 2019, podrum ponekad vlažan posle kiše. Moj broj +381 63 111 2222.';

test('own materials end to end: OTP sign-in → own portfolio → text + PDF + photo + link → protected analysis → checklist → HTML/PDF report; another account sees nothing', async (t) => {
  // Real Postgres 16 (PGlite) with every migration applied: pg-mem cannot run the seed and item-update SQL.
  const raw = await createPglitePool();
  if (!raw) { t.skip('PGlite not available (set PGLITE_PATH)'); return; }
  // RLS on, as with DB_RLS=on: signed-in requests run as role yle_app with app.account_id set.
  const pool = rlsPool(raw, true);
  const ai = fakeAI();
  const w = await startWorld({ aiFetch: ai.fetch, pool });
  const a = client(w), b = client(w);
  try {
    // 1. registration: e-mail → 6-digit code (from the fake Neon Auth inbox) → account
    const signedA = await a.signIn('anna.test@example.org');
    assert.equal(signedA.status, 200);
    assert.match(w.neon.inbox.get('anna.test@example.org')!, /^\d{6}$/, 'a 6-digit code was issued by (fake) Neon Auth');
    assert.equal((await b.signIn('boris.test@example.org')).status, 200);

    // 2. a second own portfolio; the new research goes there
    const pf = await a.call('POST', '/api/account?action=portfolio_create', { name: 'Novi Sad search' });
    assert.equal(pf.status, 201);

    // 3. own materials of every kind; the user marks nothing as needing the exact address
    const doc = await pdf(['Izvod iz katastra (fictional): kuća, površina 138 m2, parcela 420 m2.', 'Vlasnik: Petar Testović, JMBG 0101990710011']);
    const r = await a.call('POST', '/api/materials?action=analyze', {
      lang: 'en', portfolio_id: pf.json.id,
      materials: [
        { kind: 'text', role: 'listing', label: 'Listing', text: LISTING },
        { kind: 'text', role: 'seller', label: 'Seller message', text: SELLER },
        { kind: 'file', role: 'official', name: 'katastar.pdf', content_base64: doc },
        { kind: 'file', role: 'listing', name: 'facade.png', content_base64: png },
        { kind: 'url', url: 'https://listing.example.org/kuca-novi-sad?id=42&ref=test' },
      ],
    });
    assert.equal(r.status, 201, JSON.stringify({ logs: w.logs,  missing: r.json?.overview?.missing, ch: r.json?.overview?.characteristics, id: r.json?.overview?.identity }).slice(0, 1500));
    assert.equal(r.json.accessToken, undefined, 'no case token for a portfolio case');
    assert.equal(r.json.overview.identity.propertyType, 'house', 'the system worked out the type');
    const caseId = r.json.caseId as string;

    // 4. protection by source class (D10) and the address rule (D11)
    const prot = Object.fromEntries(r.json.analysis.protection.map((p: any) => [p.sourceId, p]));
    const byKind = (k: string) => r.json.materials.find((m: any) => m.kind === k && (k !== 'text' || m.role === 'listing'));
    assert.equal(prot[byKind('text').sourceId].sourceClass, 'public');
    assert.equal(prot[r.json.materials.find((m: any) => m.role === 'seller').sourceId].sourceClass, 'mixed');
    assert.equal(prot[byKind('pdf').sourceId].sourceClass, 'mixed');
    assert.equal(prot[byKind('image').sourceId].sourceClass, 'mixed', 'v0.3 rev2: not private by kind (a photo counts as mixed: property facts kept, people protected)');
    assert.equal(prot[byKind('image').sourceId].aiAllowed, true, 'v0.3 rev2 (R6): photos go to the AI');
    assert.equal(prot[byKind('url').sourceId].aiAllowed, false, 'the link is not fetched');
    assert.equal(r.json.analysis.addressForAI, 'withheld');
    const sent = ai.calls.map((c) => JSON.stringify(c.body.messages[1].content)).join('\n');
    assert.match(sent, /140 m2/, 'property facts reach the AI');
    assert.match(sent, /Agencija Kvadrat Test, tel\. \+381 21 555 0101/, 'public listing: agency business contact kept');
    assert.doesNotMatch(sent, /Petar|Testović|765 4321|111 2222|0101990710011/, 'private persons, phones and ID numbers protected');
    assert.doesNotMatch(sent, /Bulevar oslobođenja 12/, 'D11: the street address is withheld from the AI');
    assert.doesNotMatch(sent, /listing\.example\.org|id=42/, 'link not sent');
    const stored = JSON.stringify((await w.pool.query('select payload from case_events where case_id = $1', [caseId])).rows);
    assert.doesNotMatch(stored, /Testović|765 4321|111 2222|0101990710011/, 'Neon events hold only the protected copy');
    const rows = (await w.pool.query('select kind, source_class, ai_allowed, masking_version from case_materials where case_id = $1 order by created_at', [caseId])).rows;
    assert.equal(rows.length, 5);
    assert.ok(rows.every((x: any) => x.masking_version === 'mask-v0.2'));
    const keys = [...w.storage.objects.keys()];
    assert.ok(keys.some((k) => k.startsWith(`cases/${caseId}/derived/`) && k.endsWith('masked_text-mask-v0.2.txt')), 'protected copy stored privately');
    assert.ok(keys.some((k) => k.startsWith(`cases/${caseId}/materials/`) && k.endsWith('.png')), 'photo original stored privately');

    // 5. saved: the case is in the chosen portfolio, not in the default one
    const list = (await a.call('GET', '/api/account?action=portfolio')).json;
    assert.equal(list.portfolios.length, 2);
    assert.deepEqual(list.entries.map((e: any) => [e.caseId, e.portfolioId]), [[caseId, pf.json.id]]);

    // 6. checklist: start the inspection, mark one item with a note
    const s = await a.call('POST', `/api/case?id=${caseId}&action=session`, { lang: 'en' });
    assert.ok(s.status === 200 || s.status === 201, s.text.slice(0, 200));
    const seed = await a.call('POST', `/api/case?action=seed&session_id=${s.json.id}`);
    assert.equal(seed.status, 201, seed.text.slice(0, 200));
    assert.ok(seed.json.length >= 10, `checklist from the case profile: ${seed.json.length} items`);
    assert.ok(seed.json.some((i: any) => /^roof/.test(i.code)), 'house checklist (roof items)');
    const agg = (await a.call('GET', `/api/case?id=${caseId}`)).json;
    const item = agg.checklist[0];
    assert.ok(item, 'the checklist is saved with the case');
    const mark = await a.call('PATCH', `/api/case?action=item&item_id=${item.id}`, { status: 'attention', comment: 'Damp stain in the basement corner (own note).', version: item.version });
    assert.equal(mark.status, 200, mark.text.slice(0, 200));
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(4000, 5)]);
    const photo = await a.call('POST', `/api/evidence?item_id=${item.id}`, new Uint8Array(jpeg), { 'content-type': 'image/jpeg' });
    assert.equal(photo.status, 201, photo.text.slice(0, 200));
    assert.equal((await a.call('GET', `/api/evidence?id=${photo.json.id}`)).status, 200, 'owner reads the photo');
    assert.equal((await b.call('GET', `/api/evidence?id=${photo.json.id}`)).status, 404, 'other account cannot');

    // 7. report: HTML and PDF from the saved data
    const html = await a.call('GET', `/api/report?id=${caseId}&format=html`);
    assert.equal(html.status, 200);
    assert.match(html.text, /Damp stain in the basement corner/);
    assert.doesNotMatch(html.text, /Testović|765 4321|0101990710011/, 'report has no protected personal data');
    const pdfR = await fetch(`${w.base()}/api/report?id=${caseId}&format=pdf`, { headers: { cookie: a.cookie! } });
    assert.equal(pdfR.status, 200);
    assert.equal(Buffer.from(await pdfR.arrayBuffer()).subarray(0, 4).toString(), '%PDF');

    // 7b. K-018 function C: AI preliminary report — one call, saved as a case event, shown in HTML and PDF
    const draft = await a.call('POST', `/api/report?action=ai_draft&id=${caseId}&lang=en`);
    assert.equal(draft.status, 201, draft.text.slice(0, 200));
    assert.match(draft.json.draft.summary, /Preliminary summary/);
    assert.ok(draft.json.draft.nextSteps.some((x: string) => /Recheck/.test(x)), 'the inspection results reach the draft');
    // K-031: «Update» with unchanged data reuses the stored draft; the preliminary report is on screen only
    const again = await a.call('POST', `/api/report?action=ai_draft&id=${caseId}&lang=en`);
    assert.equal(again.status, 200); assert.equal(again.json.unchanged, true);
    assert.equal((await a.call('GET', `/api/report?id=${caseId}&format=pdf&kind=prelim`)).status, 400);
    const pre = await a.call('GET', `/api/report?id=${caseId}&format=html&kind=prelim`);
    assert.match(pre.text, /Preliminary assessment of the property/); assert.doesNotMatch(pre.text, /Damp stain in the basement corner/);
    const fin = await a.call('GET', `/api/report?id=${caseId}&format=html&kind=final`);
    assert.match(fin.text, /Property inspection report/); assert.match(fin.text, /Damp stain in the basement corner/);
    const html2 = await a.call('GET', `/api/report?id=${caseId}&format=html&full=1`); // the long protocol carries the draft section
    assert.match(html2.text, /id="ai-draft"/); assert.match(html2.text, /Preliminary summary/);
    const pdf2 = await fetch(`${w.base()}/api/report?id=${caseId}&format=pdf`, { headers: { cookie: a.cookie! } });
    assert.equal(pdf2.status, 200);
    assert.equal((await b.call('POST', `/api/report?action=ai_draft&id=${caseId}&lang=en`)).status, 404, 'other account cannot');
    // 8. another account: nothing of A's research is visible or changeable
    const denied = [
      await b.call('GET', `/api/case?id=${caseId}`),
      await b.call('GET', `/api/report?id=${caseId}&format=html`),
      await b.call('POST', `/api/materials?action=analyze&case_id=${caseId}`, { lang: 'en', materials: [{ kind: 'text', role: 'listing', text: 'x 50 m2 stan' }] }),
      await b.call('PATCH', `/api/case?action=item&item_id=${item.id}`, { status: 'ok', version: item.version + 1 }),
      await b.call('POST', '/api/materials?action=analyze', { lang: 'en', portfolio_id: pf.json.id, materials: [{ kind: 'text', role: 'listing', text: 'Stan 50 m2 u Nišu.' }] }),
    ];
    assert.deepEqual(denied.map((x) => x.status), [404, 404, 404, 404, 404]);
    assert.deepEqual((await b.call('GET', '/api/account?action=portfolio')).json.entries, []);

    // 9. RLS is really active on the API pool: a query WITHOUT any owner predicate, run in B's request scope,
    //    sees none of A's rows; in A's scope it sees A's case. Outside a user scope (owner role) all rows exist.
    const ids = async (email: string) => (await raw.query('select id from accounts where email = $1', [email])).rows[0].id as string;
    const look = async (accountId: string) => {
      let out: string[] = [];
      await rlsRequestScope(async () => { actAsAccount(accountId); out = (await pool.query('select id from inspection_cases')).rows.map((x: any) => x.id); })({} as never, {} as never);
      return out;
    };
    assert.deepEqual(await look(await ids('boris.test@example.org')), [], 'B sees no case at all');
    assert.deepEqual(await look(await ids('anna.test@example.org')), [caseId], 'A sees only A\'s case');
    assert.ok((await raw.query('select count(*)::int as n from properties')).rows[0].n >= 1);
  } finally { await w.close(); }
});
