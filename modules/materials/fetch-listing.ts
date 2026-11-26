// K-033: read a public listing page the buyer pasted, in a permitted way, and turn it into ordinary materials (listing text +
// photos) that then go through the existing intake and analysis. Rules:
//  - only http(s) to public addresses: every hop (redirects, robots.txt, photos) is resolved and refused when it points to a
//    private, loopback, link-local, multicast or metadata address; the connection is made to the checked address only;
//  - robots.txt of the site is respected for this bot (and for "*"); an honest User-Agent, no browser imitation;
//  - no cookies, no sign-in, no CAPTCHA solving, no retries: 401/403/407/429/451/503, a challenge page or an empty page
//    answer «blocked» and the buyer is asked to paste the text and upload the photos;
//  - only what the page states is returned (schema.org JSON-LD, Open Graph, visible text); nothing is invented.
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { request as httpsRequest } from 'node:https';
import { request as httpRequest } from 'node:http';

export const BOT_NAME = 'YourLittleEngineerBot';
export const USER_AGENT = `${BOT_NAME}/1.0 (+https://kiro-property-intelligence.vercel.app; reads one listing page a user pasted)`;
const MAX_PAGE = 2 * 1024 * 1024, MAX_IMAGE = 3 * 1024 * 1024, MAX_IMAGES = 6, MAX_IMAGE_TOTAL = 2_700_000, TIMEOUT = 10_000, MAX_REDIRECTS = 3;

export type LinkOutcome = 'ok' | 'blocked' | 'robots' | 'unsafe' | 'not_found' | 'empty' | 'failed';
export interface ListingResult {
  outcome: LinkOutcome;
  finalUrl?: string;
  title?: string;
  text?: string;           // what the page states, as plain text for the intake (facts first, then the description)
  images?: Array<{ mime: string; base64: string; url: string }>;
}

// ---------------------------------------------------------------- address safety
function privateV4(ip: string): boolean {
  const [a, b] = ip.split('.').map(Number);
  return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31)
    || (a === 192 && b === 168) || (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19)) || a >= 224;
}
function privateV6(ip: string): boolean {
  const x = ip.toLowerCase();
  if (x === '::' || x === '::1') return true;
  if (x.startsWith('::ffff:')) return privateV4(x.slice(7));
  return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x) || x.startsWith('64:ff9b:') || x.startsWith('2001:db8');
}
export function isPublicAddress(ip: string): boolean { return isIP(ip) === 4 ? !privateV4(ip) : isIP(ip) === 6 ? !privateV6(ip) : false; }

export class UnsafeUrlError extends Error {}
/** Parses and checks a URL; resolves its host; returns the checked address to connect to. */
export async function checkUrl(raw: string, resolve: (h: string) => Promise<string[]> = defaultResolve): Promise<{ url: URL; address: string }> {
  let url: URL;
  try { url = new URL(raw); } catch { throw new UnsafeUrlError('not a URL'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new UnsafeUrlError('only http(s)');
  if (url.username || url.password) throw new UnsafeUrlError('credentials in the URL');
  if (url.port && !['80', '443'].includes(url.port)) throw new UnsafeUrlError('only the standard ports');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!host || /^(localhost|.*\.local|.*\.internal|.*\.localdomain|metadata\.google\.internal)$/i.test(host)) throw new UnsafeUrlError('internal host');
  const addrs = isIP(host) ? [host] : await resolve(host);
  if (!addrs.length || !addrs.every(isPublicAddress)) throw new UnsafeUrlError('not a public address');
  return { url, address: addrs[0] };
}
async function defaultResolve(h: string): Promise<string[]> { return (await lookup(h, { all: true, verbatim: true })).map((x) => x.address); }

// ---------------------------------------------------------------- one request to a checked address
export interface RawResponse { status: number; headers: Record<string, string | string[] | undefined>; body: Buffer; tooBig: boolean }
export type Getter = (url: URL, address: string, max: number) => Promise<RawResponse>;
const defaultGet: Getter = (url, address, max) => new Promise((resolve, reject) => {
  const req = (url.protocol === 'https:' ? httpsRequest : httpRequest)({
    host: address, servername: isIP(url.hostname) ? undefined : url.hostname, port: url.port || (url.protocol === 'https:' ? 443 : 80),
    path: url.pathname + url.search, method: 'GET', timeout: TIMEOUT,
    headers: { host: url.host, 'user-agent': USER_AGENT, accept: 'text/html,application/xhtml+xml,image/*;q=0.8,*/*;q=0.5', 'accept-encoding': 'identity' },
  }, (res) => {
    const chunks: Buffer[] = []; let size = 0, tooBig = false;
    res.on('data', (c: Buffer) => { size += c.length; if (size > max) { tooBig = true; req.destroy(); return; } chunks.push(c); });
    res.on('end', () => resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks), tooBig }));
    res.on('close', () => { if (tooBig) resolve({ status: res.statusCode ?? 0, headers: res.headers, body: Buffer.concat(chunks), tooBig }); });
    res.on('error', reject);
  });
  req.on('timeout', () => req.destroy(new Error('timeout')));
  req.on('error', reject);
  req.end();
});

/** GET with redirects; every hop is checked again. */
export async function safeGet(raw: string, max: number, deps: { get?: Getter; resolve?: (h: string) => Promise<string[]> } = {}): Promise<RawResponse & { url: URL }> {
  let target = raw;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const { url, address } = await checkUrl(target, deps.resolve);
    const r = await (deps.get ?? defaultGet)(url, address, max);
    const loc = r.headers.location;
    if (r.status >= 300 && r.status < 400 && typeof loc === 'string') { target = new URL(loc, url).href; continue; }
    return { ...r, url };
  }
  throw new UnsafeUrlError('too many redirects');
}

// ---------------------------------------------------------------- robots.txt
export function robotsAllows(txt: string, path: string, agent = BOT_NAME): boolean {
  const groups: Array<{ agents: string[]; rules: Array<[boolean, string]> }> = [];
  let cur: { agents: string[]; rules: Array<[boolean, string]> } | null = null, lastWasAgent = false;
  for (const line0 of txt.split(/\r?\n/)) {
    const line = line0.replace(/#.*/, '').trim(); if (!line) continue;
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line); if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === 'user-agent') { if (!cur || !lastWasAgent) { cur = { agents: [], rules: [] }; groups.push(cur); } cur.agents.push(v.toLowerCase()); lastWasAgent = true; continue; }
    lastWasAgent = false;
    if (!cur) continue;
    if (k === 'disallow') cur.rules.push([false, v]); else if (k === 'allow') cur.rules.push([true, v]);
  }
  const mine = groups.filter((g) => g.agents.some((a) => a !== '*' && agent.toLowerCase().includes(a)));
  const use = mine.length ? mine : groups.filter((g) => g.agents.includes('*'));
  let best: [boolean, number] = [true, -1];
  const toRe = (p: string) => new RegExp('^' + p.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\\$$/, '$'));
  for (const g of use) for (const [allow, p] of g.rules) {
    if (!p) continue; // "Disallow:" with nothing = allow all
    if (toRe(p).test(path) && p.length > best[1]) best = [allow, p.length];
  }
  return best[0];
}
async function allowedByRobots(url: URL, deps: Parameters<typeof safeGet>[2]): Promise<boolean> {
  try {
    const r = await safeGet(`${url.protocol}//${url.host}/robots.txt`, 512 * 1024, deps);
    if (r.status === 401 || r.status === 403) return false; // the site closes itself to robots
    if (r.status >= 400) return true;                       // no robots.txt: no restriction stated
    return robotsAllows(r.body.toString('utf8'), url.pathname + url.search);
  } catch (e) { if (e instanceof UnsafeUrlError) throw e; return false; } // unreachable robots.txt: do not read the site
}

// ---------------------------------------------------------------- page parsing (no DOM: small, careful regexes)
const decode = (s: string) => s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n))).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)));
function meta(html: string, key: string): string | null {
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'i'), m = re.exec(html);
  if (!m) return null; const c = /content=["']([^"']*)["']/i.exec(m[0]); return c ? decode(c[1]).trim() : null;
}
function metaAll(html: string, key: string): string[] {
  const out: string[] = []; const re = new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, 'gi'); let m;
  while ((m = re.exec(html))) { const c = /content=["']([^"']*)["']/i.exec(m[0]); if (c) out.push(decode(c[1]).trim()); }
  return out;
}
function jsonLd(html: string): Array<Record<string, unknown>> {
  const out: Array<Record<string, unknown>> = []; const re = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi; let m;
  const push = (v: unknown) => { if (Array.isArray(v)) v.forEach(push); else if (v && typeof v === 'object') { const o = v as Record<string, unknown>; if (Array.isArray(o['@graph'])) push(o['@graph']); out.push(o); } };
  while ((m = re.exec(html))) { try { push(JSON.parse(m[1].trim())); } catch { /* broken JSON-LD is skipped */ } }
  return out;
}
const str = (v: unknown): string => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
function visibleText(html: string): string {
  return decode(html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>|<svg[\s\S]*?<\/svg>|<!--[\s\S]*?-->/gi, ' ')
    .replace(/<(nav|header|footer|form)[\s\S]*?<\/\1>/gi, ' ').replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section)>/gi, '\n').replace(/<[^>]+>/g, ' '))
    .replace(/[ \t\f\v]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
}
const CHALLENGE = /captcha|cf-chl|challenge-platform|just a moment|attention required|verify you are (a )?human|access denied|enable javascript and cookies|px-captcha|datadome/i;

export function parseListing(html: string, base: URL): { title: string; text: string; imageUrls: string[] } {
  const ld = jsonLd(html);
  const facts: string[] = [];
  const add = (label: string, v: unknown) => { const s = str(v).trim(); if (s) facts.push(`${label}: ${s}`); };
  const imgs: string[] = [];
  for (const o of ld) {
    const t = ([] as unknown[]).concat(o['@type'] ?? []).map(String).join(',');
    if (!/Offer|Product|Residence|House|Apartment|SingleFamilyResidence|RealEstateListing|Accommodation|Place|Place/i.test(t)) continue;
    add('Name', o.name); add('Description', o.description);
    const offer = (Array.isArray(o.offers) ? o.offers[0] : o.offers) as Record<string, unknown> | undefined;
    if (offer) { add('Price', [str(offer.price), str(offer.priceCurrency)].filter(Boolean).join(' ')); }
    if (o.price) add('Price', [str(o.price), str(o.priceCurrency)].filter(Boolean).join(' '));
    const addr = o.address as Record<string, unknown> | string | undefined;
    if (typeof addr === 'string') add('Address', addr);
    else if (addr) add('Address', [addr.streetAddress, addr.postalCode, addr.addressLocality, addr.addressRegion, addr.addressCountry].map(str).filter(Boolean).join(', '));
    const fs = o.floorSize as Record<string, unknown> | undefined; if (fs) add('Floor size', [str(fs.value), str(fs.unitCode ?? fs.unitText)].filter(Boolean).join(' '));
    add('Rooms', o.numberOfRooms); add('Bedrooms', o.numberOfBedrooms); add('Bathrooms', o.numberOfBathroomsTotal); add('Year built', o.yearBuilt);
    for (const p of ([] as unknown[]).concat(o.additionalProperty ?? [])) { const q = p as Record<string, unknown>; add(str(q.name) || 'Property', [str(q.value), str(q.unitText)].filter(Boolean).join(' ')); }
    for (const im of ([] as unknown[]).concat(o.image ?? [])) { const u = typeof im === 'string' ? im : str((im as Record<string, unknown>)?.url); if (u) imgs.push(u); }
  }
  const title = meta(html, 'og:title') || decode((/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '').trim());
  const desc = meta(html, 'og:description') || meta(html, 'description') || '';
  const price = meta(html, 'product:price:amount') || meta(html, 'og:price:amount');
  if (price) add('Price', [price, meta(html, 'product:price:currency') || meta(html, 'og:price:currency') || ''].filter(Boolean).join(' '));
  imgs.push(...metaAll(html, 'og:image'), ...metaAll(html, 'og:image:url'), ...metaAll(html, 'twitter:image'));
  // K-030: many listing sites state only one og:image and keep the object's photo gallery as links to the full images
  // (lightbox/fancybox galleries, e.g. scepanovicnekretnine.rs). Links whose target is an image file are taken in page order.
  const aRe = /<a\b[^>]*\bhref=["']([^"'#]+\.(?:jpe?g|png|webp)(?:\?[^"']*)?)["'][^>]*>/gi; let am;
  while ((am = aRe.exec(html))) imgs.push(am[1]);
  const body = visibleText(html).slice(0, 12_000);
  const text = [title && `Title: ${title}`, ...facts, desc && `Summary: ${desc}`, body && `Page text:\n${body}`].filter(Boolean).join('\n').slice(0, 19_000);
  const urls = [...new Set(imgs.map((u) => { try { return new URL(decode(u), base).href; } catch { return ''; } }).filter((u) => /^https?:/i.test(u)))];
  return { title, text, imageUrls: urls };
}

// ---------------------------------------------------------------- the whole step
export async function fetchListing(raw: string, deps: { get?: Getter; resolve?: (h: string) => Promise<string[]> } = {}): Promise<ListingResult> {
  let first: URL;
  try { first = (await checkUrl(raw, deps.resolve)).url; } catch { return { outcome: 'unsafe' }; }
  try {
    if (!(await allowedByRobots(first, deps))) return { outcome: 'robots' };
    const r = await safeGet(first.href, MAX_PAGE, deps);
    if ([401, 402, 403, 407, 429, 451, 503].includes(r.status)) return { outcome: 'blocked', finalUrl: r.url.href };
    if (r.status === 404 || r.status === 410) return { outcome: 'not_found', finalUrl: r.url.href };
    if (r.status >= 400 || r.tooBig) return { outcome: 'failed', finalUrl: r.url.href };
    if (r.url.host !== first.host && !(await allowedByRobots(r.url, deps))) return { outcome: 'robots' };
    const ct = String(r.headers['content-type'] ?? '');
    if (!/html|xml/i.test(ct)) return { outcome: 'empty', finalUrl: r.url.href };
    const html = r.body.toString('utf8');
    const parsed = parseListing(html, r.url);
    if (CHALLENGE.test(html.slice(0, 20_000)) && parsed.text.length < 1500) return { outcome: 'blocked', finalUrl: r.url.href };
    if (parsed.text.replace(/^Title:.*$/m, '').trim().length < 200) return { outcome: 'empty', finalUrl: r.url.href };
    const images: ListingResult['images'] = [];
    let total = 0;
    for (const u of parsed.imageUrls.slice(0, 12)) {
      if (images.length >= MAX_IMAGES) break;
      try {
        const iu = new URL(u);
        if (iu.host !== r.url.host && !(await allowedByRobots(iu, deps))) continue;
        const im = await safeGet(u, MAX_IMAGE, deps);
        const mime = String(im.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
        if (im.status !== 200 || im.tooBig || !['image/jpeg', 'image/png', 'image/webp'].includes(mime) || im.body.length < 2000) continue;
        const b64 = im.body.toString('base64');
        if (total + b64.length > MAX_IMAGE_TOTAL) continue;
        total += b64.length;
        images.push({ mime, base64: b64, url: im.url.href });
      } catch { /* one photo that cannot be read is skipped */ }
    }
    return { outcome: 'ok', finalUrl: r.url.href, title: parsed.title, text: parsed.text, images };
  } catch (e) {
    return { outcome: e instanceof UnsafeUrlError ? 'unsafe' : 'failed' };
  }
}

// ---------------------------------------------------------------- simple limiter (per server instance)
const hits = new Map<string, number[]>();
export function linkRateOk(key: string, perHour = 10, globalPerHour = 200): boolean {
  const now = Date.now(), cut = now - 3600_000;
  const mine = (hits.get(key) ?? []).filter((t) => t > cut), all = (hits.get('*') ?? []).filter((t) => t > cut);
  if (mine.length >= perHour || all.length >= globalPerHour) return false;
  mine.push(now); all.push(now); hits.set(key, mine); hits.set('*', all);
  return true;
}
