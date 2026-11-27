// K-037: final report layout pieces and professional names.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { professionalNames } from '../../../modules/specialists/names';
import { renderSummaryHtml, renderSummaryPdf, type SummaryDoc } from '../../../modules/report/summary';
import { ART } from '../../../modules/report/art-data';
import { readFileSync } from 'node:fs';

test('specialists are professions: a wrong personal name is replaced, other words stay', () => {
  assert.equal(professionalNames('Моисей советует проверить подвал.'), 'Инженер по сырости советует проверить подвал.');
  assert.equal(professionalNames('Позовём Моисея на осмотр.'), 'Позовём инженера по сырости на осмотр.');
  assert.equal(professionalNames('Mojsije preporučuje merenje.'), 'Inženjer za vlagu preporučuje merenje.');
  assert.equal(professionalNames('משהו לא בסדר'), 'משהו לא בסדר', 'a Hebrew word that only starts with the letters stays');
  assert.equal(professionalNames('Моисеенко'), 'Моисеенко');
});

test('the approved SVGs are embedded unchanged', () => {
  for (const k of ['moisture', 'energy', 'electrical'] as const) assert.equal(ART[k], readFileSync(`public/characters/little-engineer-${k}.svg`, 'utf8'));
});

const doc = (lang: 'ru' | 'he'): SummaryDoc => ({ lang, dir: lang === 'he' ? 'rtl' : 'ltr', title: 'T', subtitle: 'S', disclaimer: 'D', footer: 'F', brand: 'Your Little Engineer', blocks: [
  { t: 'stats', items: [{ label: 'a', value: 28, tone: 'ink' }, { label: 'b', value: 27, tone: 'ok' }, { label: 'c', value: 14, tone: 'bad' }, { label: 'd', value: 0, tone: 'blue' }] },
  { t: 'spec', spec: { img: 'moisture', name: 'Инженер по сырости', reason: 'r', text: 'x', needs: [], key: { label: 'k', value: '12,5 °C' } } },
  { t: 'plan', head: ['P', 'A', 'B', 'C'], groups: [{ title: 'G1', rows: [{ problem: 'p', action: 'a', who: 'w' }] }] },
] });

test('brand header, summary tiles, plan table and specialist character in HTML and PDF (LTR and RTL)', async () => {
  const html = renderSummaryHtml(doc('ru'));
  assert.match(html, /class="brand"><img src="data:image\/svg\+xml;base64,/); assert.match(html, /class="stats"/); assert.match(html, /<table class="plan">/); assert.match(html, /class="sh"><img/);
  for (const l of ['ru', 'he'] as const) { const pdf = await renderSummaryPdf(doc(l)); assert.equal(pdf.subarray(0, 4).toString(), '%PDF'); assert.ok(pdf.length > 3000); }
});
