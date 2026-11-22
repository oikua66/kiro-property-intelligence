import { escapeHtml as esc } from '../renderer/html';
import { reportStrings } from './i18n';
import { DRAFT_LABELS } from './ai-draft';
import type { EntryKind, ReportEntry, ReportPhoto, ReportSnapshot } from './types';

// Field Notebook v0.1 visual direction (tokens from the approved design package, copied as values, not files).
const CSS = `
:root{--paper:#f6f1e7;--surface:#fffdf8;--ink:#2b2f36;--ink2:#4a4f57;--muted:#5a5f68;--rule:#b9b3a6;--grid:rgba(47,95,147,.09);
--blue:#2f5f93;--blue-d:#244a73;--blue-t:#e6eef7;--safety:#c2491a;--safety-text:#a33d14;--safety-t:#fbe9e0;--marker:#f2c14e;--marker-t:#fdf3d6;--ok:#2f6b3a;--ok-t:#e7f1e8;
--sans:'IBM Plex Sans','IBM Plex Sans Hebrew',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;--mono:'IBM Plex Mono',ui-monospace,Menlo,Consolas,monospace;--hand:'Caveat','Segoe Print','Bradley Hand',cursive}
[dir=rtl]{--sans:'IBM Plex Sans Hebrew','IBM Plex Sans',system-ui,sans-serif}
*{box-sizing:border-box}
html{-webkit-text-size-adjust:100%}
body{margin:0;font-family:var(--sans);font-size:16px;line-height:1.5;color:var(--ink);background-color:var(--paper);
background-image:linear-gradient(var(--grid) 1px,transparent 1px),linear-gradient(90deg,var(--grid) 1px,transparent 1px);background-size:24px 24px}
main{max-width:760px;margin:0 auto;padding:24px 16px 48px}
h1{font-size:28px;line-height:1.15;letter-spacing:-.02em;margin:4px 0 2px}
h2{display:flex;align-items:center;gap:10px;font-size:20px;line-height:1.25;margin:28px 0 0;padding-block-end:8px;border-block-end:2px solid var(--ink);break-after:avoid;page-break-after:avoid}
h3{font-size:16px;margin:0}
.label{font:500 12px/1.4 var(--mono);letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
[dir=rtl] .label{letter-spacing:0;font-family:var(--sans);font-weight:600}
.meta{font:400 13px/1.4 var(--mono);color:var(--muted)}
[dir=rtl] .meta,[dir=rtl] .src,[dir=rtl] th{font-family:var(--sans);letter-spacing:0;text-transform:none}
.disclaimer{margin:16px 0 0;padding:12px 16px;border:2px solid var(--blue);border-radius:12px;background:var(--blue-t);font-size:15px}
.say{display:flex;gap:12px;align-items:center;margin:0 0 12px}
.say svg{flex:0 0 auto;width:64px;height:76px}
[dir=rtl] .say svg{transform:scaleX(-1)}
.bubble{border:2px solid var(--ink);border-radius:16px;background:var(--surface);padding:8px 14px;font-family:var(--hand);font-size:21px;line-height:1.2;color:var(--blue)}
[dir=rtl] .bubble{font-family:var(--sans);font-size:16px;font-weight:500}
.card{border:2px solid var(--ink);border-radius:12px;background:var(--surface);padding:12px 16px;margin-top:16px}
.facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:4px 16px;margin-top:8px}
.facts div{font-size:14px}.facts b{display:block;font-weight:600}
ul.entries{list-style:none;margin:0;padding:0}
ul.entries li{display:flex;gap:10px;padding:10px 0;border-block-end:1px dashed var(--rule);break-inside:avoid;page-break-inside:avoid}
.marks{flex:0 0 auto;display:flex;gap:4px;padding-block-start:3px}
.marks svg,h2 svg,td svg{width:16px;height:16px;flex:0 0 auto;vertical-align:-2px}
.body{min-width:0;flex:1}
.kind{font:500 11px/1.4 var(--mono);letter-spacing:.08em;text-transform:uppercase;color:var(--muted);margin-inline-end:6px}
[dir=rtl] .kind{letter-spacing:0;font-family:var(--sans)}
.kind.crit{color:var(--safety-text)}
.t{font-weight:600}.t.plain{font-weight:400}
.d{color:var(--ink2);font-size:15px}
.src{font:400 12px var(--mono);color:var(--muted);margin-inline-start:6px}
.empty{color:var(--muted);font-style:italic;padding:10px 0;border-block-end:1px dashed var(--rule)}
.bound{margin:8px 0 0;font-size:14px;color:var(--ok)}
ol.plain{margin:8px 0 0;padding-inline-start:20px}ol.plain li{padding:6px 0;border-block-end:1px dashed var(--rule)}
table{width:100%;border-collapse:collapse;margin-top:8px;font-size:14px}
th,td{text-align:start;vertical-align:top;padding:6px 8px;border-block-end:1px dashed var(--rule)}
th{font:500 11px var(--mono);text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
tr{break-inside:avoid;page-break-inside:avoid}
.st{white-space:nowrap}.st-attention{color:var(--safety-text);font-weight:600}.st-ok{color:var(--ok)}.st-not_checked{color:var(--muted)}
.photos{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:16px;margin-top:12px}
figure{margin:0;border:2px solid var(--ink);border-radius:12px;background:var(--surface);padding:8px;break-inside:avoid;page-break-inside:avoid}
figure img{display:block;width:100%;height:auto;max-height:320px;object-fit:contain;border-radius:6px;background:#eee}
.noimg{display:flex;align-items:center;justify-content:center;min-height:140px;border:1px dashed var(--rule);border-radius:6px;color:var(--muted);font-size:13px;text-align:center;padding:8px}
figcaption{font-size:13px;margin-top:6px}
footer{margin-top:32px;font-size:13px;color:var(--muted);border-block-start:1px dashed var(--rule);padding-block-start:12px}
.lt{direction:ltr;unicode-bidi:isolate}
@page{size:A4;margin:16mm 14mm}
@media print{body{background:#fff}main{max-width:none;padding:0}.card,figure{box-shadow:none}a{color:inherit}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
`;

/** Evidence marks: shape + word, never colour alone (design §3). */
const MARK: Record<EntryKind | 'critical', string> = {
  observed: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="#2f5f93"/></svg>',
  documented: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="2.5" y="1.5" width="11" height="13" rx="1.5" fill="none" stroke="#2f5f93" stroke-width="1.6"/><path d="M5 6h6M5 9h6M5 12h3" stroke="#2f5f93" stroke-width="1.4"/></svg>',
  claimed: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M2 3h12v8H7l-3 3v-3H2z" fill="none" stroke="#2b2f36" stroke-width="1.6" stroke-linejoin="round"/></svg>',
  inferred: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="#2f5f93" stroke-width="1.6" stroke-dasharray="2.4 2"/></svg>',
  unknown: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#5a5f68" stroke-width="1.5"/><path d="M6.3 6.3a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1v.5" fill="none" stroke="#5a5f68" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="11.6" r=".9" fill="#5a5f68"/></svg>',
  not_checked: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#5a5f68" stroke-width="1.5"/><path d="M6.3 6.3a1.8 1.8 0 1 1 2.4 1.7c-.5.2-.7.6-.7 1.1v.5" fill="none" stroke="#5a5f68" stroke-width="1.4" stroke-linecap="round"/><circle cx="8" cy="11.6" r=".9" fill="#5a5f68"/></svg>',
  couldnt_check: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6.2" fill="none" stroke="#5a5f68" stroke-width="1.5"/><path d="M4 12 12 4M3.5 8.5 8.5 3.5M7.5 12.5l5-5" stroke="#5a5f68" stroke-width="1.1"/></svg>',
  no_issue: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><rect x="1.5" y="1.5" width="13" height="13" rx="2" fill="#2f6b3a"/><path d="M4.5 8.2 7 10.6l4.6-5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  critical: '<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M8 1.5 15 14H1z" fill="#c2491a"/><path d="M8 6v4" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/><circle cx="8" cy="12" r="1" fill="#fff"/></svg>',
};

/** Little Engineer, small report pose (original simple drawing for the app; poses: done / caution / empty). */
function engineer(pose: 'done' | 'caution' | 'empty'): string {
  const mouth = pose === 'done' ? '<path d="M27 37q5 5 10 0" fill="none" stroke="#2b2f36" stroke-width="2" stroke-linecap="round"/>'
    : pose === 'caution' ? '<circle cx="32" cy="38" r="2.4" fill="none" stroke="#2b2f36" stroke-width="2"/>' : '<path d="M28 38h8" stroke="#2b2f36" stroke-width="2" stroke-linecap="round"/>';
  const board = pose === 'done' ? '<path d="M44 58l3 3 6-7" fill="none" stroke="#2f5f93" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'
    : pose === 'caution' ? '<path d="M48 51l4 8h-8z" fill="#c2491a"/>' : '';
  return `<svg viewBox="0 0 64 76" width="64" height="76" aria-hidden="true">
<path d="M18 74V58q0-10 14-10t14 10v16z" fill="#2f5f93" stroke="#2b2f36" stroke-width="2"/><path d="M18 66h28" stroke="#f2c14e" stroke-width="3"/>
<circle cx="32" cy="32" r="13" fill="#f1d3bd" stroke="#2b2f36" stroke-width="2"/>
<path d="M18 24c0-15 28-15 28 0z" fill="#c2491a" stroke="#2b2f36" stroke-width="2"/><rect x="14" y="22" width="36" height="5" rx="2.5" fill="#c2491a" stroke="#2b2f36" stroke-width="2"/>
<circle cx="27" cy="32" r="3.6" fill="#fff" fill-opacity=".5" stroke="#2b2f36" stroke-width="1.6"/><circle cx="37" cy="32" r="3.6" fill="#fff" fill-opacity=".5" stroke="#2b2f36" stroke-width="1.6"/>
${mouth}<rect x="40" y="48" width="18" height="22" rx="2" fill="#fffdf8" stroke="#2b2f36" stroke-width="2"/>${board}</svg>`;
}

function entry(e: ReportEntry, S: ReturnType<typeof reportStrings>, strongTitle = true): string {
  const marks = (e.critical ? MARK.critical : '') + MARK[e.kind];
  const kind = (e.critical ? `<span class="kind crit">${esc(S.critical)}</span>` : '') + `<span class="kind">${esc(S.kind[e.kind])}</span>`;
  const lang = e.lang ? ` lang="${esc(e.lang)}"` : '';
  return `<li data-kind="${e.kind}"${e.critical ? ' data-critical="true"' : ''}><span class="marks">${marks}</span><div class="body">${kind}`
    + `<span class="t${strongTitle ? '' : ' plain'}"${lang}>${esc(e.title)}</span>`
    + (e.source ? `<span class="src">· ${esc(e.source)}</span>` : '')
    + (e.detail ? `<div class="d"${lang}>${esc(e.detail)}${e.photos ? ` · 📷 ${e.photos}` : ''}</div>` : e.photos ? `<div class="d">📷 ${e.photos}</div>` : '')
    + '</div></li>';
}

function section(id: string, title: string, entries: ReportEntry[], S: ReturnType<typeof reportStrings>, icon: string, strong = true, extra = ''): string {
  const body = entries.length ? `<ul class="entries">${entries.map((e) => entry(e, S, strong)).join('')}</ul>` : `<p class="empty">${esc(S.empty)}</p>`;
  return `<section id="${id}" aria-labelledby="${id}-h"><h2 id="${id}-h">${icon}${esc(title)}</h2>${extra}${body}</section>`;
}

function photo(p: ReportPhoto, S: ReturnType<typeof reportStrings>): string {
  const img = p.available && p.data && /^image\/(jpeg|png|webp)$/.test(p.mimeType)
    ? `<img src="data:${p.mimeType};base64,${p.data}" alt="${esc(`${S.photo(p.index)}${p.itemTitle ? ` — ${p.itemTitle}` : ''}`)}">`
    : `<div class="noimg" role="img" aria-label="${esc(S.photo(p.index))}">${esc(p.reason ?? S.photoMissing)}</div>`;
  const kb = Math.max(1, Math.round(p.sizeBytes / 1024));
  return `<figure id="photo-${p.index}">${img}<figcaption><b>${esc(S.photo(p.index))}</b>${p.itemTitle ? ` — ${esc(p.itemTitle)}` : ''}<br>`
    + `<span class="meta lt">${esc(p.capturedAt.slice(0, 16).replace('T', ' '))} UTC · ${esc(p.mimeType)} · ${kb} ${esc(S.kb)} · sha256 ${esc(p.sha256.slice(0, 12))}</span></figcaption></figure>`;
}

/** Renders a report snapshot to a self-contained, printable HTML page. Pure function of the snapshot. */
export function renderReportHtml(s: ReportSnapshot): string {
  const S = reportStrings(s.lang);
  const date = s.generatedAt.slice(0, 10);
  const pose = s.summary.checked === 0 ? 'empty' : s.summary.criticalOpen > 0 ? 'caution' : 'done';
  const bubble = S.character[pose];
  const icon = (k: EntryKind | 'none') => (k === 'none' ? '' : MARK[k]);
  const sec = s.sections;
  const facts = s.property.facts.length
    ? `<div class="facts">${s.property.facts.map((f) => `<div><b>${esc(f.label)}</b>${esc(f.value)}</div>`).join('')}</div>` : '';
  const checklist = s.checklist.length
    ? `<table><thead><tr><th>#</th><th>${esc(S.th.item)}</th><th>${esc(S.th.status)}</th><th>${esc(S.th.note)}</th></tr></thead><tbody>${s.checklist.map((r, i) => `<tr>`
      + `<td>${i + 1}</td><td>${r.critical ? `${MARK.critical} <span class="kind crit">${esc(S.critical)}</span>` : ''}${esc(r.title)}<div class="meta">${esc(r.elementLabel)}</div></td>`
      + `<td class="st st-${r.status}">${esc(S.status[r.status])}${r.photoIds.length ? ` · 📷 ${r.photoIds.length}` : ''}</td><td>${esc(r.comment)}</td></tr>`).join('')}</tbody></table>`
    : `<p class="empty">${esc(S.empty)}</p>`;
  const questions = s.questions.length
    ? `<table><thead><tr><th>${esc(S.th.question)}</th><th>${esc(S.th.status)}</th><th>${esc(S.sellerSaid)}</th></tr></thead><tbody>${s.questions.map((q) => `<tr>`
      + `<td><span lang="${esc(q.lang)}">${esc(q.text)}</span>${q.translation ? `<div class="meta">${esc(S.translation)} (${esc(q.translation.lang)}, ${esc(q.translation.origin)}): <span lang="${esc(q.translation.lang)}">${esc(q.translation.text)}</span></div>` : ''}${q.itemTitle ? `<div class="meta">${esc(q.itemTitle)}</div>` : ''}</td>`
      + `<td class="st">${esc(S.qStatus[q.status])}</td>`
      + `<td>${q.answer ? `${MARK.claimed} <span class="kind">${esc(S.kind.claimed)}</span><span lang="${esc(q.answer.lang)}">${esc(q.answer.text)}</span>${q.answerTranslation ? `<div class="meta">${esc(S.translation)} (${esc(q.answerTranslation.lang)}): <span lang="${esc(q.answerTranslation.lang)}">${esc(q.answerTranslation.text)}</span></div>` : ''}` : '—'}</td></tr>`).join('')}</tbody></table>`
    : `<p class="empty">${esc(S.empty)}</p>`;
  const list = (items: string[]) => (items.length ? `<ol class="plain">${items.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>` : `<p class="empty">${esc(S.empty)}</p>`);

  return `<!doctype html><html lang="${s.lang}" dir="${s.dir}"><head><meta charset="utf-8">`
    + `<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">`
    + `<title>${esc(S.title)} — ${esc(s.property.title)}</title><style>${CSS}</style></head><body><main>`
    + `<div class="say">${engineer(pose)}<p class="bubble">${esc(bubble)}</p></div>`
    + `<p class="label">${esc(s.property.kicker)}</p><h1>${esc(S.title)}</h1>`
    + `<p class="meta">${esc(S.versionLine(s.version.label, date))} · ${esc(S.caseRef)} <span class="lt">${esc(s.caseRef.shortRef)}</span> · ${esc(S.snapshot)} <span class="lt">${esc(s.snapshotId)}</span></p>`
    + `<p class="disclaimer" role="note">${esc(S.disclaimer)}</p>`
    + `<div class="card" aria-label="${esc(S.propertyAria)}"><h3>${esc(s.property.title)}</h3>${s.property.subtype ? `<p class="meta">${esc(s.property.subtype)}</p>` : ''}${facts}</div>`
    + `<section id="summary" aria-labelledby="summary-h"><h2 id="summary-h">${esc(S.summary)}</h2>${list(s.summary.lines)}</section>`
    + (s.overviewAvailable ? '' : `<p class="empty">${esc(S.noOverview)}</p>`)
    + aiDraftHtml(s, esc, list)
    + section('observed', S.h.observed, sec.observed, S, icon('observed'))
    + section('documented', S.h.documented, sec.documented, S, icon('documented'), false)
    + section('claimed', S.h.claimed, sec.claimed, S, icon('claimed'), false)
    + section('reasoning', S.h.reasoning, sec.reasoning, S, icon('inferred'), false)
    + section('unknown', S.h.unknown, sec.unknown, S, icon('unknown'), false)
    + section('no-issue', S.h.noIssue, sec.noIssue, S, icon('no_issue'), true, `<p class="bound">${esc(S.noIssueBound)}</p>`)
    + `<section id="specialists" aria-labelledby="specialists-h"><h2 id="specialists-h">${esc(S.h.specialists)}</h2>${list(sec.specialists)}</section>`
    + `<section id="next-tests" aria-labelledby="next-tests-h"><h2 id="next-tests-h">${esc(S.h.nextTests)}</h2>${list(sec.nextTests)}</section>`
    + section('sources', S.h.sources, sec.sources, S, '', false)
    + `<section id="checklist" aria-labelledby="checklist-h"><h2 id="checklist-h">${esc(S.h.checklist)}</h2>${checklist}</section>`
    + `<section id="questions" aria-labelledby="questions-h"><h2 id="questions-h">${esc(S.h.questions)}</h2>${questions}</section>`
    + `<section id="photos" aria-labelledby="photos-h"><h2 id="photos-h">${esc(S.h.photos)}</h2>${s.photos.length ? `<div class="photos">${s.photos.map((p) => photo(p, S)).join('')}</div>` : `<p class="empty">${esc(S.empty)}</p>`}</section>`
    + `<footer>${esc(S.created)}: <span class="lt">${esc(s.generatedAt.replace('T', ' ').slice(0, 16))} UTC</span> · ${esc(S.caseRef)} <span class="lt">${esc(s.caseRef.caseId)}</span>`
    + (s.generator ? ` · ${esc(S.generatedBy)}: <span class="lt">${esc(s.generator.provider)}</span> (${esc((S.generatorKind as Record<string, string>)[s.generator.kind] ?? s.generator.kind)})` : '')
    + `<br>${esc(S.disclaimer)}</footer>`
    + `</main></body></html>`;
}

/** K-018 function C: the AI preliminary report section (only when a draft exists). Texts are escaped like all others. */
function aiDraftHtml(s: ReportSnapshot, esc: (v: string) => string, list: (items: string[]) => string): string {
  const d = s.aiDraft;
  if (!d) return '';
  const L = DRAFT_LABELS[(s.lang in DRAFT_LABELS ? s.lang : 'en') as keyof typeof DRAFT_LABELS];
  const part = (h: string, xs: string[]) => (xs.length ? `<h3>${esc(h)}</h3>${list(xs)}` : '');
  return `<section id="ai-draft" aria-labelledby="ai-draft-h"><h2 id="ai-draft-h">${esc(L.title)}</h2>`
    + `<p class="disclaimer" role="note">${esc(L.note)} (${esc(d.model)}, ${esc(d.generatedAt.slice(0, 10))})</p><p>${esc(d.summary)}</p>`
    + part(L.established, d.established) + part(L.contradictions, d.contradictions) + part(L.risks, d.risks) + part(L.unknowns, d.unknowns) + part(L.nextSteps, d.nextSteps)
    + '</section>';
}
