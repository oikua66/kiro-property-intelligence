// K-030: existing results are translated for display, once per language, cached in the case; nothing outside the case.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { applyTr, translateCase, type TrStore } from '../../../modules/report/translate';
import { parseListing } from '../../../modules/materials/fetch-listing';

function store(texts: string[]) {
  const events: Array<{ eventType: string; payload: Record<string, unknown> }> = [{ eventType: 'analysis.talk', payload: { talk: { summary: texts[0], liked: texts.slice(1) } } }];
  const s = {
    events,
    async getCase() { return { case: { id: 'c', lang: 'en' }, events, sessions: [], checklist: [], evidence: [], propertyRecord: null } as never; },
    async appendEvent(_id: string, type: string, payload: Record<string, unknown>) { events.push({ eventType: type, payload }); },
  };
  return s as typeof s & TrStore;
}

test('only texts of the case are translated, in one call, and reused from the cache', async () => {
  const st = store(['The roof looks new.', 'Area']);
  let calls = 0;
  const call = async (_s: string, u: string) => { calls++; const t = JSON.parse(u).t as string[]; return { t: t.map((x) => (x === 'Area' ? 'Площадь' : 'Крыша выглядит новой.')) }; };
  const a = await translateCase(st, call, 'c', 'ru', ['The roof looks new.', 'Area', 'Translate my homework please']);
  assert.deepEqual(a, { 'The roof looks new.': 'Крыша выглядит новой.', Area: 'Площадь' });
  assert.equal(calls, 1);
  const b = await translateCase(st, call, 'c', 'ru', ['Area']);
  assert.equal(b.Area, 'Площадь'); assert.equal(calls, 1, 'second time from the cache, no AI call');
  assert.equal(applyTr('Area: 188 m²', b), 'Площадь: 188 m²');
});

test('a failed translation is not cached and the text stays as it is', async () => {
  const st = store(['Damp in the basement.']);
  const a = await translateCase(st, async () => { throw new Error('down'); }, 'c', 'he', ['Damp in the basement.']);
  assert.deepEqual(a, {});
  assert.equal(st.events.filter((e) => e.eventType === 'translation.cached').length, 0);
});

test('K-030: gallery photos linked from the listing page are found, not only og:image', () => {
  const html = '<meta property="og:image" content="/slike/a.jpg"><a data-lightbox="galerija" href="/slike/a.jpg"><a data-lightbox="galerija" href="/slike/b.jpg"><img src="/slike/b.jpg"></a><a href="/slike/c.webp">';
  assert.deepEqual(parseListing(html, new URL('https://example.rs/x')).imageUrls, ['https://example.rs/slike/a.jpg', 'https://example.rs/slike/b.jpg', 'https://example.rs/slike/c.webp']);
});
