import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENTS, ENGINEER_PHRASES, generateAdaptiveChecklist } from '../../../modules/inspection-case/checklist-rules';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';
import { parseProfile } from '../../../modules/inspection-case/profile';
import { Script } from 'node:vm';
import inspect from '../../../api/inspect';

const house = parseProfile({ country: 'Serbia', type: 'house', floors: 2, area_m2: 160, plot_m2: 450, year_built_claimed: 1998, rooms: 6, heating: 'gas boiler', water_supply: 'city supply', sewage: 'city sewer' });

test('2-storey 160 m2 house gets at least 20 trilingual items with unique codes', () => {
  const items = generateAdaptiveChecklist(house);
  assert.ok(items.length >= 20, `got ${items.length}`);
  assert.equal(new Set(items.map((i) => i.code)).size, items.length);
  for (const i of items) {
    assert.ok(ELEMENTS[i.element], `unknown element ${i.element}`);
    for (const l of ['ru', 'sr', 'en'] as const) {
      assert.ok(i.title[l].length > 3 && i.guidance[l].length > 10, `${i.code}/${l}`);
    }
  }
  assert.ok(items.some((i) => i.code === 'stairs') && items.some((i) => i.code === 'slab'), 'two floors add stairs and slab');
});

test('unknown characteristics are marked unknown and never invented', () => {
  const items = generateAdaptiveChecklist(house);
  const by = (c: string) => items.find((i) => i.code === c)!;
  assert.equal(by('roof-cover').basis, 'unknown');
  assert.equal(by('found-cracks').basis, 'unknown');
  assert.equal(by('elec-panel').basis, 'unknown');
  assert.equal(by('heat-source').basis, 'claimed');
  assert.match(by('heat-source').guidance.en, /gas boiler/);
  assert.doesNotMatch(by('roof-cover').guidance.en, /tile|metal|slate/i);
  assert.match(by('roof-cover').guidance.en, /Not stated/);
});

test('different profiles give different checklists', () => {
  const one = generateAdaptiveChecklist({ ...house, floors: 1 });
  assert.ok(!one.some((i) => i.code === 'stairs'));
  const small = generateAdaptiveChecklist({ ...house, area_m2: 60 });
  assert.ok(!small.some((i) => i.code === 'rooms-walk'));
  const apt = generateAdaptiveChecklist(parseProfile({ country: 'Serbia', type: 'apartment', floors: 1, area_m2: 55 }));
  assert.ok(apt.some((i) => i.code === 'apt-balcony'));
  assert.ok(!apt.some((i) => /^(roof|found|site|attic)/.test(i.code)));
  const other = generateAdaptiveChecklist(parseProfile({ country: 'Serbia', type: 'other', floors: 1, area_m2: 80 }));
  assert.ok(other.length >= 10 && other.length < generateAdaptiveChecklist(house).length);
});

test('wording stays preliminary: no certified or guaranteed claims', () => {
  const text = JSON.stringify([generateAdaptiveChecklist(house), ENGINEER_PHRASES]);
  assert.doesNotMatch(text, /certif|сертифиц|guarantee|гарант|безопасно жить|safe to buy/i);
});

test('mobile page: viewport, tap targets, media query, valid script, no secrets', () => {
  const html = renderInspectionPage();
  assert.match(html, /<meta name="viewport" content="width=device-width,initial-scale=1/);
  assert.match(html, /--tap:52px/, 'Field Notebook primary target 52 px');
  assert.match(html, /--touch:44px/);
  assert.match(html, /@media\(min-width:640px\)/);
  assert.match(html, /\.st\{display:grid;grid-template-columns:repeat\(2,minmax\(0,1fr\)\)/, 'status tiles are 2 columns on narrow screens');
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(scripts.length, 1);
  assert.doesNotThrow(() => new Script(scripts[0]));
  assert.doesNotMatch(html, /eval\(|document\.write|postgres(ql)?:\/\//);
  assert.doesNotMatch(html.split('id="boot">')[1].split('</script>')[0], /</, 'boot JSON is HTML-safe');
});

test('photo UI: camera + upload buttons, preview before sending, private viewer, CSP allows blob images only', () => {
  const html = renderInspectionPage();
  assert.match(html, /setAttribute\('capture','environment'\)/);
  assert.match(html, /image\/jpeg,image\/png,image\/webp,image\/heic,image\/heif/);
  assert.match(html, /class:'preview'/, 'preview step exists before sending');
  assert.match(html, /x-case-token/);
  assert.doesNotMatch(html, /blob\.vercel-storage|BLOB_READ_WRITE_TOKEN|BLOB_STORE_ID/, 'no storage details in the page');
  const headers: Record<string, string> = {};
  const res: any = { statusCode: 0, setHeader: (k: string, v: string) => { headers[k.toLowerCase()] = v; }, end: () => undefined };
  inspect({ method: 'GET' } as any, res);
  assert.match(headers['content-security-policy'], /img-src 'self' data: blob:/);
  assert.match(headers['content-security-policy'], /connect-src 'self'/);
  assert.doesNotMatch(headers['content-security-policy'], /https?:/, 'no external origins');
});
