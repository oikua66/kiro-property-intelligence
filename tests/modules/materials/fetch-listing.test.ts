import test from 'node:test';
import assert from 'node:assert/strict';
import { checkUrl, fetchListing, isPublicAddress, robotsAllows, type Getter } from '../../../modules/materials/fetch-listing';

// K-033: offline (fake DNS and fake HTTP): address safety on every hop, robots.txt, blocking, parsing what the page states.
const dns = (map: Record<string, string[]>) => async (h: string) => map[h] ?? [];
const PAGE = `<html><head><title>Kuća 120 m2</title><meta property="og:title" content="Kuća, 120 m², Niš"><meta property="og:description" content="Prodaje se kuća sa placem.">
<meta property="og:image" content="/img/1.jpg"><meta property="og:image" content="https://cdn.example.com/2.jpg">
<script type="application/ld+json">{"@context":"https://schema.org","@type":"SingleFamilyResidence","name":"Kuća u Nišu","address":{"addressLocality":"Niš","addressCountry":"RS"},"floorSize":{"value":120,"unitCode":"MTK"},"numberOfRooms":4,"offers":{"@type":"Offer","price":95000,"priceCurrency":"EUR"}}</script>
</head><body><nav>menu</nav><p>${'Opis kuće. Grejanje na gas, PVC stolarija, septička jama. '.repeat(6)}</p><script>var x=1</script></body></html>`;
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(4000, 7)]);

function site(routes: Record<string, { status: number; type?: string; body?: string | Buffer; location?: string }>): { get: Getter; seen: string[] } {
  const seen: string[] = [];
  const get: Getter = async (url, address) => {
    seen.push(`${address} ${url.href}`);
    const r = routes[url.href] ?? { status: 404 };
    return { status: r.status, headers: { 'content-type': r.type ?? 'text/html; charset=utf-8', ...(r.location ? { location: r.location } : {}) }, body: Buffer.from(r.body ?? ''), tooBig: false };
  };
  return { get, seen };
}

test('addresses: private, loopback, link-local, metadata and IPv6 local are refused; public ones pass', async () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1']) assert.equal(isPublicAddress(ip), false, ip);
  for (const ip of ['93.184.216.34', '2606:4700::1111']) assert.equal(isPublicAddress(ip), true, ip);
  await assert.rejects(checkUrl('http://localhost/x', dns({})));
  await assert.rejects(checkUrl('http://169.254.169.254/latest/meta-data', dns({})));
  await assert.rejects(checkUrl('https://evil.example/x', dns({ 'evil.example': ['10.0.0.5'] })), 'a public name that resolves inside');
  await assert.rejects(checkUrl('https://user:pw@site.example/x', dns({ 'site.example': ['93.184.216.34'] })));
  await assert.rejects(checkUrl('ftp://site.example/x', dns({})));
  await assert.rejects(checkUrl('https://site.example:8080/x', dns({ 'site.example': ['93.184.216.34'] })));
  assert.equal((await checkUrl('https://site.example/x', dns({ 'site.example': ['93.184.216.34'] }))).address, '93.184.216.34');
});

test('robots.txt: our group wins over *, longest rule wins, empty Disallow allows', () => {
  const txt = 'User-agent: *\nDisallow: /oglasi/\nAllow: /oglasi/javno/\n\nUser-agent: BadBot\nDisallow: /';
  assert.equal(robotsAllows(txt, '/oglasi/123'), false);
  assert.equal(robotsAllows(txt, '/oglasi/javno/5'), true);
  assert.equal(robotsAllows(txt, '/drugo'), true);
  assert.equal(robotsAllows('User-agent: YourLittleEngineerBot\nDisallow: /', '/x'), false);
  assert.equal(robotsAllows('User-agent: *\nDisallow:', '/x'), true);
});

test('a permitted page: facts from JSON-LD and Open Graph, the visible text, photos; nothing invented', async () => {
  const { get, seen } = site({
    'https://site.example/robots.txt': { status: 200, type: 'text/plain', body: 'User-agent: *\nAllow: /' },
    'https://site.example/oglas/1': { status: 200, body: PAGE },
    'https://site.example/img/1.jpg': { status: 200, type: 'image/jpeg', body: JPG },
    'https://cdn.example.com/robots.txt': { status: 404 },
    'https://cdn.example.com/2.jpg': { status: 200, type: 'image/jpeg', body: JPG },
  });
  const r = await fetchListing('https://site.example/oglas/1', { get, resolve: dns({ 'site.example': ['93.184.216.34'], 'cdn.example.com': ['93.184.216.35'] }) });
  assert.equal(r.outcome, 'ok');
  assert.match(r.text!, /Price: 95000 EUR/); assert.match(r.text!, /Address: Niš, RS/); assert.match(r.text!, /Floor size: 120 MTK/); assert.match(r.text!, /Rooms: 4/);
  assert.match(r.text!, /Grejanje na gas/); assert.doesNotMatch(r.text!, /var x=1|menu/, 'scripts and navigation are dropped');
  assert.doesNotMatch(r.text!, /Year built|Bathrooms/, 'a fact the page does not state is not added');
  assert.equal(r.images!.length, 2);
  assert.ok(seen.every((x) => /^93\.184\.216\.3[45] /.test(x)), 'every request went to the checked public address');
});

test('blocked, robots, unsafe redirect and empty pages ask the buyer to paste the text and upload photos', async () => {
  const resolve = dns({ 'site.example': ['93.184.216.34'], 'inner.example': ['10.0.0.9'] });
  const go = (routes: Parameters<typeof site>[0], url = 'https://site.example/oglas/1') => fetchListing(url, { get: site(routes).get, resolve });
  const robotsOk = { 'https://site.example/robots.txt': { status: 200, type: 'text/plain', body: 'User-agent: *\nAllow: /' } };
  assert.equal((await go({ ...robotsOk, 'https://site.example/oglas/1': { status: 403 } })).outcome, 'blocked');
  assert.equal((await go({ ...robotsOk, 'https://site.example/oglas/1': { status: 429 } })).outcome, 'blocked');
  assert.equal((await go({ ...robotsOk, 'https://site.example/oglas/1': { status: 200, body: '<html><title>Just a moment...</title><div id="cf-chl">challenge</div></html>' } })).outcome, 'blocked');
  assert.equal((await go({ 'https://site.example/robots.txt': { status: 200, type: 'text/plain', body: 'User-agent: *\nDisallow: /oglas/' } })).outcome, 'robots');
  assert.equal((await go({ ...robotsOk, 'https://site.example/oglas/1': { status: 302, location: 'https://inner.example/admin' } })).outcome, 'unsafe', 'a redirect inside is refused');
  assert.equal((await go({ ...robotsOk, 'https://site.example/oglas/1': { status: 200, body: '<html><title>x</title><div id="root"></div></html>' } })).outcome, 'empty', 'a page built only by JavaScript');
  assert.equal((await go({ ...robotsOk, 'https://site.example/oglas/1': { status: 404 } })).outcome, 'not_found');
  assert.equal((await go({}, 'http://127.0.0.1/x')).outcome, 'unsafe');
});
