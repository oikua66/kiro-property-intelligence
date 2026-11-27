import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import inspect from '../../../api/inspect';
import { PUBLIC_CONTENT } from '../../../modules/public/content-data';
import { selectEvidenceStorage, S3EvidenceStorage } from '../../../modules/inspection-case/evidence';

// K-012a: root "/" on Vercel is a rewrite to the existing /api/inspect page; the page talks to /api/* only.
const vercel = JSON.parse(readFileSync('vercel.json', 'utf8'));

test('vercel.json rewrites "/" to the existing inspection page, and only that', () => {
  assert.deepEqual(vercel.rewrites, [{ source: '/', destination: '/api/inspect' }]);
  for (const r of vercel.rewrites) assert.ok(existsSync(`${r.destination.replace(/^\//, '')}.ts`), `${r.destination} has a function`);
  assert.equal(vercel.headers, undefined);
  // K-020: old sign-in and registration addresses go to the open welcome page (temporary redirects, nothing else)
  for (const r of vercel.redirects) { assert.equal(r.destination, '/'); assert.equal(r.permanent, false); }
  assert.ok(vercel.redirects.some((r: any) => /register/.test(r.source) && /signin/.test(r.source) && /account/.test(r.source)));
  assert.equal(vercel.env, undefined, 'no environment values in vercel.json');
  assert.equal(vercel.build?.env, undefined);
});

test('PDF runtime files are included for the report function and exist locally', () => {
  const inc = vercel.functions['api/report.ts'].includeFiles as string;
  assert.match(inc, /pdfkit\/js\/data/); assert.match(inc, /dejavu-fonts-ttf\/ttf/);
  assert.ok(existsSync('node_modules/pdfkit/js/data/Helvetica.afm'));
  assert.ok(existsSync('node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf'));
  for (const fn of Object.keys(vercel.functions)) assert.ok(existsSync(fn), fn);
});

test('root page smoke: real UI, relative API calls only, no secrets, strict CSP', async () => {
  const server = createServer((req, res) => inspect(req, res));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  try {
    const r = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
    assert.equal(r.status, 200);
    assert.match(r.headers.get('content-type')!, /text\/html/);
    const csp = r.headers.get('content-security-policy')!;
    assert.match(csp, /connect-src 'self'/); assert.match(csp, /frame-ancestors 'none'/);
    const html = await r.text();
    assert.match(html, /<title>Your Little Engineer<\/title>/);
    for (const api of ['/api/case', '/api/evidence', '/api/questions', '/api/report']) assert.ok(html.includes(`'${api}`) || html.includes(`"${api}`), `page calls ${api}`);
    // K-040: the only absolute URLs are the approved provider reference links of the Privacy page (plain links, never fetched)
    const own = PUBLIC_CONTENT.providers.reduce((h, x) => h.split(x.url).join(''), html);
    assert.doesNotMatch(own, /https?:\/\/(?!www\.w3\.org)[a-z0-9.-]+\.[a-z]{2,}/i, 'no other absolute external URLs in the page');
    assert.doesNotMatch(html, /S3_|BLOB_|DATABASE_URL|CASE_API_TOKEN|OPENAI_|postgres(ql)?:\/\/|ovh\.net/i, 'no secret names (the provider name «OpenAI» in the Privacy text is fine)');
    const post = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, { method: 'POST' });
    assert.equal(post.status, 405);
  } finally { server.close(); }
});

test('Preview S3 configuration initializes the OVH adapter without errors (fake values, no network)', () => {
  const env = {
    EVIDENCE_STORAGE: 'ovh-s3', S3_ENDPOINT: 'https://s3.eu-west-par.io.cloud.ovh.net/', S3_REGION: 'eu-west-par',
    S3_BUCKET: 'just2digi-infrastructure', S3_PREFIX: 'kiro-property-intelligence/', S3_ENVIRONMENT: 'development',
    S3_FORCE_PATH_STYLE: 'false', S3_ACCESS_KEY_ID: 'placeholder-id', S3_SECRET_ACCESS_KEY: 'placeholder-secret',
  } as NodeJS.ProcessEnv;
  const choice = selectEvidenceStorage(env);
  assert.equal(choice.reason, undefined);
  assert.ok(choice.storage instanceof S3EvidenceStorage);
  assert.equal(choice.storage!.backend, 'ovh-s3:just2digi-infrastructure/kiro-property-intelligence/development/');
  const noKey = selectEvidenceStorage({ ...env, S3_SECRET_ACCESS_KEY: '' });
  assert.equal(noKey.storage, null); assert.match(noKey.reason!, /credentials/);
});
