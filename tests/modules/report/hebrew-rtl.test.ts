// K-018 rework: Hebrew (RTL) and full localization of generated texts (v0.3 01 §4 p.0, 04; design HANDOFF §6).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';
import { ELEMENTS, ENGINEER_PHRASES, generateAdaptiveChecklist } from '../../../modules/inspection-case/checklist-rules';
import { parseProfile } from '../../../modules/inspection-case/profile';
import { IntakeService } from '../../../modules/property-intake/service';
import { DEMO_FIXTURES } from '../../../fixtures/intake/demo-properties';
import { localizeOverview, parseDisplayLang } from '../../../modules/property-intake/overview-i18n';
import type { FreeOverview } from '../../../modules/property-intake/types';
import { demoApartmentVisit, demoHouseVisit } from '../../../fixtures/report/demo-visit';
import { buildReportSnapshot, renderReportHtml, renderReportPdf } from '../../../modules/report';
import { visualRunsRtl, stripControls } from '../../../modules/report/bidi';

const HEB = /[\u05D0-\u05EA]/;
const NOW = new Date('2026-11-18T12:00:00Z');
/** Text outside FSI…PDI isolates (isolates hold data: names, quotes, numbers). */
const outsideData = (s: string) => s.replace(/\u2068[^\u2069]*\u2069/g, '');
/** English template words that must not survive in a translated text (outside data). */
const ENGLISH = /\b(the|is|are|of|and|with|reported|not verified|inferred|Ask|Order|Clear|Treat|start with|Living area|Floors?|Roof|Heating|years old)\b/;

test('page: every UI dictionary has Hebrew for every English key', () => {
  const html = renderInspectionPage();
  const names = ['T', 'TP', 'TQ', 'TO', 'TA', 'TM', 'TX'];
  for (const n of names) {
    const start = html.indexOf(`var ${n}={`);
    assert.ok(start > 0, `dictionary ${n}`);
    const block = html.slice(start, html.indexOf('\n};', start));
    const line = (l: string) => { const x = block.split('\n').find((y) => y.startsWith(` ${l}:{`)); assert.ok(x, `${n}.${l}`); return Function(`return ${x!.trim().slice(3).replace(/,$/, '')}`)() as Record<string, string>; };
    const en = line('en'), he = line('he');
    for (const k of Object.keys(en)) {
      assert.ok(k in he, `${n}.he.${k} missing`);
      if (en[k] && !/^(app|showCyr|showLat|m_pdf|mk_iban)$/.test(k) && en[k] !== he[k]) assert.match(he[k], HEB, `${n}.he.${k} is Hebrew`);
    }
  }
});

test('page: Hebrew switch, RTL direction, Hebrew font and RTL rules of the design', () => {
  const html = renderInspectionPage();
  assert.match(html, /LANGS=\['ru','sr','en','he'\]/);
  assert.match(html, /document\.documentElement\.dir=rtl\(\)\?'rtl':'ltr'/);
  assert.match(html, /function srv\(\)\{return st\.lang;\}/, 'rework 2: the stored language is the UI language (no EN substitution)');
  assert.match(html, /langNotReady:/, 'a database without the Hebrew migration is reported, not hidden');
  assert.match(html, /if\(!had\)st\.lang='en'/, 'K-031: English on the first visit');
  assert.match(html, /@media\(min-width:1280px\)\{body\.has-tabs main>\.say:first-of-type\{position:fixed/, 'companion column');
  assert.match(html, /@font-face\{font-family:'IBM Plex Sans Hebrew';font-weight:500;[^}]*ibm-plex-sans-hebrew-hebrew-500-normal\.woff2/);
  assert.match(html, /\[dir=rtl\]\{--sans:'IBM Plex Sans Hebrew'/);
  assert.match(html, /\[dir=rtl\] \.char\{transform:scaleX\(-1\)\}/, 'character mirrors');
  assert.match(html, /\[dir=rtl\] \.bubble\{border-radius:14px 4px 14px 14px\}/);
  assert.match(html, /letter-spacing:0;text-transform:none/, 'no letter-spacing / uppercase in Hebrew');
  assert.match(html, /type:'email',dir:'ltr'/);
  assert.match(html, /type:'url',dir:'ltr'/);
  assert.match(html, /&format='\+format\+'&kind='\+kind\+'&lang='\+st\.lang/, 'report in the UI language');
  assert.doesNotMatch(html, /margin:0 4px 6px 0|margin:6px 8px 0 0/, 'logical margins');
});

test('checklist, element labels and engineer phrases have Hebrew', () => {
  for (const [k, e] of Object.entries(ELEMENTS)) assert.match(e.label.he, HEB, k);
  for (const [k, list] of Object.entries(ENGINEER_PHRASES)) for (const p of list) assert.match(p.he, HEB, k);
  const profiles = [
    parseProfile({ country: 'Serbia', type: 'house', floors: 2, area_m2: 160, plot_m2: 450, year_built_claimed: 1998, rooms: 6, heating: 'gas boiler', water_supply: 'own well', sewage: 'septic tank', has_basement: true }),
    parseProfile({ country: 'Serbia', type: 'apartment', floors: 1, area_m2: 54, unit_floor: 5, building_floors: 5, has_elevator: true, has_balcony: true }),
    parseProfile({ country: 'Serbia', type: 'apartment', floors: 1, area_m2: 120, unit_floor: 1 }),
  ];
  for (const p of profiles) for (const i of generateAdaptiveChecklist(p)) {
    assert.match(i.title.he, HEB, `${i.code} title`);
    assert.match(i.guidance.he, HEB, `${i.code} guidance`);
    assert.doesNotMatch(outsideData(i.guidance.he).replace('upotrebna dozvola', ''), /[A-Za-z]{3,}/, `${i.code}: no English outside data`);
  }
});

async function overviews(): Promise<FreeOverview[]> {
  const svc = new IntakeService();
  return [(await svc.analyze(DEMO_FIXTURES.house)).overview, (await svc.analyze(DEMO_FIXTURES.apartment)).overview];
}

test('overview display copy: every deterministic template is translated (he, ru, sr); data stays as given', async () => {
  for (const ov of await overviews()) {
    const before = JSON.stringify(ov);
    for (const lang of ['he', 'ru', 'sr'] as const) {
      const o = localizeOverview(ov, lang);
      const texts = [o.identity.title, o.disclaimer, ...o.characteristics.map((x) => x.text), ...o.uncertain.map((x) => x.text), ...o.contradictions.map((x) => x.text),
        ...o.missing.map((x) => x.question), ...o.focusAreas.flatMap((f) => [f.title, f.why]), ...o.nextActions, ...o.unsupportedInputs.map((u) => u.reason)];
      for (const t of texts) {
        assert.doesNotMatch(outsideData(t), ENGLISH, `${lang}: ${t}`);
        if (lang === 'he') assert.match(t, HEB, `he: ${t}`);
      }
    }
    assert.equal(JSON.stringify(ov), before, 'the stored overview is not changed');
    assert.equal(localizeOverview(ov, 'en'), ov);
  }
  assert.equal(parseDisplayLang('he'), 'he');
  assert.equal(parseDisplayLang('de'), null);
});

test('report: complete Hebrew strings, RTL HTML and a Hebrew PDF', async () => {
  for (const mk of [demoHouseVisit, demoApartmentVisit]) {
    const v = await mk();
    const s = await buildReportSnapshot({ aggregate: v.aggregate, overview: v.overview, questions: v.questions, readPhoto: async (id) => ({ bytes: v.photos.get(id)!, contentType: 'image/png' }), lang: 'he', now: NOW });
    assert.equal(s.dir, 'rtl');
    for (const t of [...s.summary.lines, ...s.sections.specialists, ...s.sections.nextTests, s.property.title, ...s.property.facts.map((f) => f.label)]) assert.match(t, HEB, t);
    for (const e of [...s.sections.reasoning, ...s.sections.unknown, ...s.sections.documented]) assert.doesNotMatch(outsideData(e.title), ENGLISH, e.title);
    for (const r of s.checklist) { assert.match(r.title, HEB, r.code); assert.match(r.elementLabel, HEB, r.code); }
    const html = renderReportHtml(s);
    assert.match(html, /<html lang="he" dir="rtl">/);
    assert.doesNotMatch(html, /<th>(Item|Status|Note|Question)<\/th>/);
    const pdf = await renderReportPdf(s);
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
    assert.ok(pdf.length > 20_000);
    assert.ok((await renderReportPdf(s)).equals(pdf), 'same snapshot, same PDF bytes');
  }
});

test('bidi: Hebrew words right to left, Latin and numbers keep their order', () => {
  const vis = (s: string) => visualRunsRtl(s).map((r) => (r.rtl ? `<${r.text}>` : r.text)).join('');
  // a Hebrew word is passed in logical order (fontkit reverses it); word order is reversed
  assert.equal(vis('פרוטוקול בדיקה'), '<בדיקה> <פרוטוקול>');
  // a number with a Hebrew unit: the number stays a number, at the right of the unit
  assert.equal(vis('54 מ״ר'), '<מ״ר> 54');
  // Latin text with a number keeps its order (W7)
  assert.equal(vis('הערה: Damp line about 40 cm high'), 'Damp line about 40 cm high <הערה:>');
  // isolated data keeps its punctuation; mirrored brackets in RTL
  assert.equal(vis('נטען: \u2068gas boiler.\u2069'), 'gas boiler. <נטען:>');
  assert.equal(vis('(הסקה)'), '<)הסקה(>', 'brackets mirrored before fontkit reverses the word');
  assert.equal(stripControls('\u2068a\u2069'), 'a');
});

test('page: Field Notebook HANDOFF items fixed in the K-018 rework', () => {
  const html = renderInspectionPage();
  assert.match(html, /class:'savestate'[^;]*role:'status','aria-live':'polite'/, 'save state in the top bar');
  assert.match(html, /ss_offline:/, 'offline state is said honestly');
  assert.match(html, /tmr=setTimeout\(flush,600\)/, 'note autosave, debounced 600 ms');
  assert.match(html, /el\('fieldset',\{class:'st'\}/, 'status tiles are a radio group in a fieldset');
  assert.match(html, /type:'radio',name:'st-'\+it\.id/);
  assert.match(html, /\['all','critical','open','done'\]/, 'filter chips');
  assert.match(html, /t\('critOpen'\)\+co/, 'critical items not checked yet');
  assert.match(html, /'data-show':'larger'/, 'seller display: larger text');
  assert.match(html, /class:'thumbx',type:'button','aria-label':t\('removePhoto'\)/, 'remove button on each photo');
  assert.match(html, /@media\(min-width:1024px\)\{body\.has-tabs nav\.tabs\{/, 'desktop sidebar');
  assert.match(html, /function cyrUi\(root\)/, 'Serbian UI in Cyrillic');
  // K-020: language buttons are on the landing page only (one choice per visit), each named in its own language
  assert.match(html, /'data-ln':'langs',role:'radiogroup','aria-label':t\('lnLang2'\)/, 'K-031: header language group');
  assert.doesNotMatch(html, /'data-lang':l/, 'no language switch in the header');
  assert.match(html, /h\.setAttribute\('tabindex','-1'\)/, 'focus moves to the heading on route change');
  assert.match(html, /setTimeout\(endSplash,5000\)/, 'K-042: first-run splash, 5 s after it is shown');
  assert.match(html, /'data-splash':'skip'/, 'Skip intro');
});
