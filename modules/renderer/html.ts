import type { PropertyRecord } from '../storage/types';
import type { RenderOptions, RenderedPropertyPage } from './types';

function esc(value: unknown): string {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function objectRows(value: unknown): string {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return '';
  return Object.entries(value as Record<string, unknown>)
    .map(([k, v]) => `<tr><th>${esc(k)}</th><td>${esc(typeof v === 'object' ? JSON.stringify(v) : v)}</td></tr>`)
    .join('');
}

function arrayList(value: unknown): string {
  if (!Array.isArray(value) || value.length === 0) return '<p class="muted">No data</p>';
  return `<ul>${value.map((item) => `<li>${esc(typeof item === 'object' ? JSON.stringify(item) : item)}</li>`).join('')}</ul>`;
}

export function renderPropertyHtml(record: PropertyRecord, options: RenderOptions = {}): RenderedPropertyPage {
  const propertyId = String(record.property_id ?? 'unknown');
  const location = record.location as Record<string, unknown> | null | undefined;
  const property = record.property as Record<string, unknown> | null | undefined;
  const price = record.price as Record<string, unknown> | null | undefined;
  const quality = (record.data_quality ?? {}) as Record<string, unknown>;
  const sources = Array.isArray(record.sources) ? record.sources : [];
  const conflicts = Array.isArray(quality.conflicts) ? quality.conflicts : [];
  const title = options.title ?? ([property?.type, location?.city, location?.address].filter(Boolean).join(' · ') || `Property ${propertyId}`);

  const html = `<!doctype html>
<html lang="${esc(options.locale ?? 'en')}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${esc(title)}</title>
<style>
:root{font-family:Inter,system-ui,sans-serif;background:#f6f7f9;color:#17181a}body{margin:0}main{max-width:1100px;margin:auto;padding:32px}.hero,.card{background:white;border:1px solid #e4e6ea;border-radius:18px;padding:24px;margin-bottom:18px}.hero h1{margin:0 0 8px;font-size:34px}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:18px}.metric{font-size:28px;font-weight:700}.muted{color:#70757d}table{width:100%;border-collapse:collapse}th,td{text-align:left;vertical-align:top;border-bottom:1px solid #eceef1;padding:9px 6px}th{width:34%;color:#555}ul{padding-left:20px}.badge{display:inline-block;background:#eef2ff;border-radius:999px;padding:6px 10px;margin:3px;font-size:13px}pre{white-space:pre-wrap;word-break:break-word;background:#111;color:#eee;border-radius:12px;padding:16px;overflow:auto}</style>
</head>
<body><main>
<section class="hero"><div class="muted">Property Intelligence Platform · M9 Renderer</div><h1>${esc(title)}</h1><div class="muted">Canonical record: ${esc(propertyId)} · schema ${esc(record.schema_version ?? '')}</div></section>
<section class="grid">
<div class="card"><div class="muted">Sources</div><div class="metric">${sources.length}</div></div>
<div class="card"><div class="muted">Conflicts retained</div><div class="metric">${conflicts.length}</div></div>
<div class="card"><div class="muted">Confidence</div><div class="metric">${esc(quality.confidence ?? '—')}</div></div>
<div class="card"><div class="muted">Completeness</div><div class="metric">${esc(quality.completeness ?? '—')}</div></div>
</section>
<section class="grid">
<div class="card"><h2>Location</h2><table>${objectRows(location)}</table></div>
<div class="card"><h2>Property</h2><table>${objectRows(property)}</table></div>
<div class="card"><h2>Price</h2><table>${objectRows(price)}</table></div>
<div class="card"><h2>Description</h2><table>${objectRows(record.description)}</table></div>
</section>
<section class="grid">
<div class="card"><h2>Features</h2>${arrayList(record.features)}</div>
<div class="card"><h2>Risks</h2>${arrayList(record.risks)}</div>
<div class="card"><h2>Observations</h2>${arrayList(record.observations)}</div>
<div class="card"><h2>Recommendations</h2>${arrayList(record.recommendations)}</div>
</section>
<section class="card"><h2>Provenance / sources</h2>${sources.length ? sources.map((s) => `<span class="badge">${esc(JSON.stringify(s))}</span>`).join('') : '<p class="muted">No sources</p>'}</section>
<section class="card"><h2>Conflicts</h2>${arrayList(conflicts)}</section>
${options.includeRawJson ? `<section class="card"><h2>Raw canonical record</h2><pre>${esc(JSON.stringify(record, null, 2))}</pre></section>` : ''}
</main></body></html>`;

  return { propertyId, title, html, sourceCount: sources.length, conflictCount: conflicts.length };
}
