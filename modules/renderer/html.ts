import type { PropertyRecord } from '../storage/types';
import type { RenderOptions, RenderedPropertyPage } from './types';

type Obj = Record<string, unknown>;
function obj(v: unknown): Obj { return v !== null && typeof v === 'object' && !Array.isArray(v) ? v as Obj : {}; }
function list(v: unknown): unknown[] { return Array.isArray(v) ? v : []; }
function value(v: unknown): string { return v == null || v === '' ? '' : String(v); }
function esc(v: unknown): string {
  return value(v).replaceAll('&', '&amp;').replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;');
}
/** Shared HTML escaping (also used by the K-010 inspection protocol renderer). */
export const escapeHtml = esc;
function link(v: unknown, allowed: string[]): string {
  if (typeof v !== 'string') return '';
  try {
    const u = new URL(v);
    return u.protocol === 'https:' && allowed.some((host) => u.hostname === host || u.hostname.endsWith('.' + host))
      ? u.href : '';
  } catch { return ''; }
}
function display(v: unknown): string { return value(v) || '—'; }
function metric(v: unknown, suffix = ''): string { return value(v) ? esc(v) + suffix : '—'; }
function formatPrice(p: Obj): string {
  const n = Number(p.amount);
  if (!Number.isFinite(n) || p.amount == null || p.amount === '') return 'Цена не указана';
  const c = value(p.currency).toUpperCase();
  const symbol = c === '$' || c === 'USD' ? '$' : c === '€' || c === 'EUR' ? '€' : c === 'UAH' || c === '₴' ? '₴' : c;
  return new Intl.NumberFormat('uk-UA', { maximumFractionDigits: 0 }).format(n) + (symbol ? ' ' + esc(symbol) : '');
}
function itemsHtml(values: unknown): string {
  const a = list(values).filter((x) => typeof x === 'string' || typeof x === 'number');
  return a.length ? '<div class="tags">' + a.map((x) => '<span class="tag">' + esc(x) + '</span>').join('') + '</div>' : '<p class="subtle">Нет данных</p>';
}
function detail(label: string, v: unknown): string {
  return '<div class="detail"><dt>' + esc(label) + '</dt><dd>' + esc(display(v)) + '</dd></div>';
}

export function renderPropertyHtml(record: PropertyRecord, options: RenderOptions = {}): RenderedPropertyPage {
  const id = value(record.property_id) || 'unknown';
  const location = obj(record.location);
  const property = obj(record.property);
  const price = obj(record.price);
  const description = obj(record.description);
  const quality = obj(record.data_quality);
  const sources = list(record.sources).map(obj);
  const conflicts = list(quality.conflicts);
  const photos = list(record.media).map((item) => link(obj(item).url, ['riastatic.com', 'dom.ria.com']))
    .filter(Boolean).slice(0, 36);
  const source = sources.find((s) => link(s.source_url, ['dom.ria.com', 'ria.com'])) ?? {};
  const sourceHref = link(source.source_url, ['dom.ria.com', 'ria.com']);
  const sourceName = value(source.source_name) || 'Источник объявления';
  const loc = [location.city, location.district, location.street, location.building]
    .map(value).filter(Boolean).join(', ');
  const title = options.title || [value(property.type) || 'Недвижимость', value(location.city)]
    .filter(Boolean).join(' в ') || 'Объект недвижимости';
  const descriptionText = value(description.original) || value(description.title);
  const inspected = property.inspected === true;
  const pageTitle = esc(title);
  const hero = photos.length
    ? '<div class="gallery"><a class="photo-main" href="' + esc(photos[0]) + '" target="_blank" rel="noopener noreferrer" aria-label="Открыть первое фото"><img src="' + esc(photos[0]) + '" alt="' + pageTitle + '" fetchpriority="high"></a>' +
      '<div class="photo-side">' + photos.slice(1, 3).map((u, i) => '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" aria-label="Фото ' + (i + 2) + '"><img src="' + esc(u) + '" loading="lazy" alt="Фотография объекта"></a>').join('') +
      (photos.length < 2 ? '<div class="photo-empty">Фото объекта</div>' : '') + '</div></div>' +
      '<div class="thumbs">' + photos.slice(0, 12).map((u, i) => '<a href="' + esc(u) + '" target="_blank" rel="noopener noreferrer" aria-label="Открыть фото ' + (i + 1) + '"><img loading="lazy" src="' + esc(u) + '" alt="Фото ' + (i + 1) + '"></a>').join('') + '</div>'
    : '<div class="no-image"><span>▧</span><p>Фотографии пока недоступны</p></div>';
  const pct = typeof quality.completeness === 'number' && Number.isFinite(quality.completeness)
    ? Math.round(Math.min(1, Math.max(0, quality.completeness)) * 100) : null;
  const facts = [
    ['Площадь', metric(property.area_m2, ' м²')],
    ['Комнат', metric(property.rooms)],
    ['Этаж', value(property.floor) ? esc(property.floor) + (value(property.floors_total) ? ' / ' + esc(property.floors_total) : '') : '—'],
    ['Тип сделки', esc(display(property.transaction_type))],
  ];
  const factsHtml = facts.map(([label, val]) => '<div class="fact"><span>' + esc(label) + '</span><strong>' + val + '</strong></div>').join('');
  const external = sourceHref ? '<a class="button primary" href="' + esc(sourceHref) + '" target="_blank" rel="noopener noreferrer">Оригинал на ' + esc(sourceName) + ' ↗</a>' : '';
  const about = descriptionText ? '<p class="description">' + esc(descriptionText) + '</p>' : '<p class="subtle">Описание пока отсутствует.</p>';
  const extra = options.includeRawJson ? '<details class="technical"><summary>Техническая запись (JSON)</summary><pre>' + esc(JSON.stringify(record, null, 2)) + '</pre></details>' : '';

  const css = [
    ':root{color-scheme:light;font-family:Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#142330;background:#f5f7f8;font-synthesis:none}',
    '*{box-sizing:border-box}body{margin:0}a{color:inherit;text-decoration:none}button{font:inherit}',
    '.top{background:#fff;border-bottom:1px solid #e5e9ed}.top-inner{max-width:1220px;margin:auto;padding:17px 28px;display:flex;align-items:center;justify-content:space-between;gap:16px}',
    '.brand{display:flex;align-items:center;gap:12px;font-size:17px;font-weight:800;letter-spacing:-.4px}.mark{width:35px;height:35px;border-radius:12px;background:#123c39;color:#fff;display:grid;place-items:center;font-weight:800}',
    '.top-note{font-size:12px;color:#75828d}.wrap{max-width:1220px;padding:30px 28px 76px;margin:auto}',
    '.eyebrow{font-size:12px;letter-spacing:1.7px;text-transform:uppercase;color:#438d7d;font-weight:800}',
    '.heading{display:flex;gap:24px;align-items:flex-end;justify-content:space-between;margin:11px 0 24px;flex-wrap:wrap}',
    'h1{font-size:clamp(30px,4vw,49px);line-height:1.1;letter-spacing:-1.6px;margin:0 0 12px}h2{font-size:21px;letter-spacing:-.5px;margin:0 0 19px}',
    '.address{font-size:15px;color:#687985;margin:0;line-height:1.6}.price-top{font-size:clamp(26px,3vw,37px);font-weight:850;white-space:nowrap;letter-spacing:-.9px}',
    '.price-caption{font-size:12px;text-align:right;color:#83909a;margin-top:4px}',
    '.gallery{display:grid;grid-template-columns:2fr 1fr;gap:9px;height:min(52vw,485px);min-height:260px;border-radius:22px;overflow:hidden;background:#dde6e7}',
    '.photo-main,.photo-side>a{display:block;overflow:hidden}.photo-main img,.photo-side img{width:100%;height:100%;object-fit:cover;display:block;transition:transform .3s}.photo-main:hover img,.photo-side>a:hover img{transform:scale(1.025)}',
    '.photo-side{display:grid;grid-template-rows:1fr 1fr;gap:9px;min-height:0}.photo-empty{display:grid;place-items:center;color:#8a969d;background:#e9eff1}',
    '.thumbs{display:flex;gap:8px;overflow-x:auto;padding:12px 1px 5px}.thumbs a{display:block;flex:0 0 94px;height:68px;border-radius:9px;overflow:hidden;background:#e6ecef}.thumbs img{width:100%;height:100%;object-fit:cover}',
    '.no-image{border-radius:22px;background:linear-gradient(130deg,#e6efec,#d3e1de);min-height:300px;display:flex;align-items:center;justify-content:center;flex-direction:column;color:#5a7771}.no-image span{font-size:67px}',
    '.layout{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(280px,1fr);gap:22px;margin-top:25px;align-items:start}',
    '.stack{display:grid;gap:22px}.card{background:#fff;border:1px solid #e5eaed;border-radius:20px;padding:28px;box-shadow:0 4px 20px rgba(21,47,56,.025)}',
    '.facts{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.fact{border-radius:13px;background:#f3f7f6;padding:16px;min-height:99px;display:flex;justify-content:space-between;flex-direction:column;gap:12px}.fact span{font-size:12px;color:#71818a}.fact strong{font-size:19px;font-weight:800}',
    '.description{line-height:1.8;color:#334953;font-size:15px;white-space:pre-wrap;overflow-wrap:anywhere;margin:0}',
    '.subtle{color:#8a969e;font-size:14px}.details{display:grid;grid-template-columns:1fr 1fr;gap:0 26px}.detail{padding:15px 0;border-bottom:1px solid #edf0f2;display:flex;justify-content:space-between;gap:12px}.detail dt{color:#798993;font-size:13px}.detail dd{margin:0;text-align:right;font-size:13px;font-weight:650;overflow-wrap:anywhere}',
    '.tags{display:flex;gap:9px;flex-wrap:wrap}.tag{background:#eff5f3;color:#34645e;border-radius:20px;padding:8px 12px;font-size:12px}',
    '.price-card{position:sticky;top:18px}.price-large{font-size:clamp(30px,3vw,40px);font-weight:850;letter-spacing:-1px;margin:5px 0 9px}.button{display:flex;width:100%;align-items:center;justify-content:center;border:1px solid #dbe4e6;padding:15px;border-radius:12px;font-weight:750;font-size:14px;margin-top:16px;text-align:center}.button.primary{background:#126b5c;color:white;border-color:#126b5c}.button.primary:hover{background:#0c554a}',
    '.muted-note{color:#8a959d;font-size:12px;line-height:1.7;margin:18px 0 0}.status{display:inline-flex;gap:7px;align-items:center;color:#347968;background:#eaf5f1;border-radius:40px;padding:8px 11px;font-size:11px;font-weight:750}',
    '.signal{margin-top:14px}.bar{height:7px;border-radius:20px;background:#edf1f3;overflow:hidden;margin-top:10px}.bar>span{display:block;height:100%;background:#31a888;border-radius:20px}',
    '.meta{display:grid;gap:12px;margin-top:16px}.meta-row{display:flex;justify-content:space-between;gap:15px;font-size:12px}.meta-row span{color:#83919a}.meta-row strong{overflow-wrap:anywhere;text-align:right}',
    '.footer{color:#8a959d;font-size:12px;line-height:1.8;margin-top:35px;border-top:1px solid #e3e9ec;padding-top:22px}.technical{margin-top:30px;border:1px solid #e0e5e8;border-radius:14px;padding:15px}.technical summary{cursor:pointer}.technical pre{white-space:pre-wrap;overflow-wrap:anywhere;font-size:11px}',
    '@media(max-width:900px){.layout{grid-template-columns:1fr}.price-card{position:static}.facts{grid-template-columns:repeat(2,1fr)}.top-note{display:none}}',
    '@media(max-width:600px){.wrap{padding:24px 15px 50px}.top-inner{padding:15px}.heading{align-items:flex-start;margin-bottom:20px}.heading h1{letter-spacing:-.8px}.price-top{font-size:28px}.price-caption{text-align:left}.gallery{height:310px;min-height:0;grid-template-columns:1fr}.photo-side{display:none}.card{padding:21px;border-radius:17px}.details{grid-template-columns:1fr}.thumbs a{flex-basis:75px;height:58px}}'
  ].join('');

  const html = [
    '<!doctype html><html lang="' + esc(options.locale || 'uk') + '"><head><meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1"><meta name="theme-color" content="#123c39">',
    '<meta name="referrer" content="strict-origin-when-cross-origin">',
    '<title>' + pageTitle + ' | Property Intelligence</title><style>' + css + '</style></head><body>',
    '<header class="top"><div class="top-inner"><div class="brand"><span class="mark">P</span>Property Intelligence</div><div class="top-note">Independent property information · Preview</div></div></header>',
    '<main class="wrap"><div class="eyebrow">Объект недвижимости / ' + esc(display(property.transaction_type)) + '</div>',
    '<div class="heading"><div><h1>' + pageTitle + '</h1><p class="address">⌖ ' + esc(loc || 'Адрес не указан') + '</p></div><div><div class="price-top">' + formatPrice(price) + '</div><div class="price-caption">Цена из объявления, не оценка платформы</div></div></div>',
    hero,
    '<div class="layout"><div class="stack">',
    '<section class="card"><h2>Главное об объекте</h2><div class="facts">' + factsHtml + '</div></section>',
    '<section class="card"><h2>Описание</h2>' + about + '</section>',
    '<section class="card"><h2>Расположение</h2><dl class="details">' +
      detail('Город', location.city) + detail('Район', location.district) +
      detail('Улица', location.street) + detail('Дом', location.building) +
      detail('Область', location.state) + detail('Страна', location.country) + '</dl></section>',
    '<section class="card"><h2>Дополнительные сведения</h2>' + itemsHtml(record.features) + '</section>',
    '</div><aside class="stack">',
    '<section class="card price-card"><div class="eyebrow">Предложение</div><div class="price-large">' + formatPrice(price) + '</div>',
    '<div class="status">● Данные из ' + esc(sourceName) + '</div>' + external + '<a class="button" href="/api/inspection?type=' + (value(property.type).toLowerCase().includes('квар') || value(property.type).toLowerCase().includes('apartment') ? 'apartment' : 'house') + '">Начать предварительный осмотр →</a>',
    '<p class="muted-note">Связь с продавцом, актуальность цены и доступность объекта уточняйте на сайте источника.</p></section>',
    '<section class="card"><h2>Качество данных</h2><div class="status">' + (inspected ? 'Отмечена проверка источником' : '● Не подтверждено выездным осмотром') + '</div>',
    '<div class="signal"><div class="meta-row"><span>Заполненность записи</span><strong>' + (pct == null ? '—' : String(pct) + '%') + '</strong></div><div class="bar"><span style="width:' + (pct ?? 0) + '%"></span></div></div>',
    '<div class="meta"><div class="meta-row"><span>Источников</span><strong>' + sources.length + '</strong></div><div class="meta-row"><span>Конфликтов в данных</span><strong>' + conflicts.length + '</strong></div></div>',
    '<p class="muted-note">Заполненность — не гарантия достоверности. Платформа пока не проводила техническую или юридическую проверку объекта.</p></section>',
    '</aside></div>',
    extra,
    '<footer class="footer">Property Intelligence Platform · Предварительная информационная карточка на основе открытого объявления. Не является оценочным, техническим или юридическим заключением.' +
      (sourceHref ? '<br>Источник: <a href="' + esc(sourceHref) + '" target="_blank" rel="noopener noreferrer"><u>' + esc(sourceName) + ' ↗</u></a>' : '') + '</footer>',
    '</main></body></html>'
  ].join('');
  return { propertyId: id, title, html, sourceCount: sources.length, conflictCount: conflicts.length };
}
