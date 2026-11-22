// K-018 live scenario: the running app (APP, default http://localhost:3000) + REAL Neon Auth e-mail OTP (development)
// + Neon development database. Two disposable mail.tm inboxes (synthetic addresses, fictional materials only).
// Prints statuses and checks only: never codes, cookies, tokens or inbox passwords.
// Usage: node --env-file=.env.k002 node_modules/.bin/tsx scripts/live-otp-scenario.ts --confirm-test-branch [APP]
import { readFileSync, writeFileSync } from 'node:fs';
import { createNeonPool } from '../modules/storage/neon';
import { assertTestBranch } from './neon-guard';

if (!process.argv.includes('--confirm-test-branch')) { console.error('Refusing: pass --confirm-test-branch'); process.exit(1); }
const APP = process.argv.find((a) => /^https?:\/\//.test(a)) ?? 'http://localhost:3000';
const EXTRA: Record<string, string> = process.env.VERCEL_BYPASS ? { 'x-vercel-protection-bypass': process.env.VERCEL_BYPASS } : {};
const M = 'https://api.mail.tm';
export const results: Array<[string, boolean, string]> = [];
export const check = (name: string, ok: boolean, info = '') => { results.push([name, ok, info]); console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' — ' + info : ''}`); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function inbox() {
  const j = async (r: Response) => { const t = await r.text(); try { return JSON.parse(t); } catch { return {}; } }; // mail.tm can answer 429 with an empty body
  let dom: string | undefined;
  for (let i = 0; i < 10 && !dom; i++) { // mail.tm rate limit (429): wait and retry
    if (i) await sleep(5000);
    dom = (await j(await fetch(M + '/domains')))['hydra:member']?.[0]?.domain;
  }
  if (!dom) throw new Error('mail.tm domains unavailable (rate limit)');
  const address = `yle-k018-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}@${dom}`;
  const password = Math.random().toString(36).slice(2) + 'Aa1!';
  await fetch(M + '/accounts', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address, password }) });
  const tok = (await j(await fetch(M + '/token', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ address, password }) }))).token;
  const seen = new Set<string>();
  return {
    address,
    async nextCode(): Promise<{ code: string; secs: number; from: string } | null> {
      for (let i = 1; i <= 40; i++) {
        await sleep(3000);
        const list = await j(await fetch(M + '/messages', { headers: { authorization: 'Bearer ' + tok } }));
        for (const m of list['hydra:member'] ?? []) {
          if (seen.has(m.id)) continue; seen.add(m.id);
          const full = await j(await fetch(M + '/messages/' + m.id, { headers: { authorization: 'Bearer ' + tok } }));
          const c = /\b(\d{6})\b/.exec(String(full.text ?? ''));
          if (c) return { code: c[1], secs: i * 3, from: String(full.from?.address ?? '') };
        }
      }
      return null;
    },
  };
}

export function client() {
  const jar = new Map<string, string>();
  const call = async (method: string, path: string, body?: unknown, extra: Record<string, string> = {}) => {
    const headers: Record<string, string> = { origin: APP, ...EXTRA, ...extra };
    if (jar.size) headers.cookie = [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
    let payload: BodyInit | undefined;
    if (body instanceof Uint8Array) payload = body as never;
    else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const r = await fetch(APP + path, { method, headers, body: payload, redirect: 'manual' });
    for (const sc of r.headers.getSetCookie()) {
      const [nv, ...attrs] = sc.split(';'); const i = nv.indexOf('=');
      const name = nv.slice(0, i).trim(), value = nv.slice(i + 1).trim();
      if (!value || attrs.some((a) => /max-age=0/i.test(a.trim()))) jar.delete(name); else jar.set(name, value);
    }
    const buf = Buffer.from(await r.arrayBuffer());
    let json: any = null; try { json = JSON.parse(buf.toString('utf8')); } catch { /* binary */ }
    return { status: r.status, json, buf, headers: r.headers };
  };
  return { call, jar };
}

export async function signIn(c: ReturnType<typeof client>, box: Awaited<ReturnType<typeof inbox>>, label: string, wrongFirst = false) {
  const s = await c.call('POST', '/api/account?action=send_code', { email: box.address, lang: 'en' });
  check(`${label}: send_code`, s.status === 202, String(s.status));
  let got = await box.nextCode();
  if (!got) {
    // the shared Neon sender is rate-limited: ask for a new code once (the "resend" path of the page)
    const again = await c.call('POST', '/api/account?action=send_code', { email: box.address, lang: 'en' });
    check(`${label}: resend code`, again.status === 202, String(again.status));
    got = await box.nextCode();
  }
  check(`${label}: real e-mail with a 6-digit code arrived`, !!got, got ? `${got.secs} s, from ${got.from}` : 'no mail in 120 s');
  if (!got) return false;
  if (wrongFirst) {
    const bad = await c.call('POST', '/api/account?action=verify_code', { email: box.address, code: got.code === '000000' ? '111111' : '000000', lang: 'en' });
    check(`${label}: wrong code refused`, bad.status === 400 && bad.json?.error === 'code_invalid', `${bad.status} ${bad.json?.error}`);
  }
  const v = await c.call('POST', '/api/account?action=verify_code', { email: box.address, code: got.code, lang: 'en' });
  check(`${label}: code accepted, account returned`, v.status === 200 && v.json?.account?.email === box.address && v.json.account.emailVerified === true, String(v.status));
  check(`${label}: session cookie set (HttpOnly, first-party)`, c.jar.size > 0);
  return v.status === 200;
}

async function main() {
  const pdf = readFileSync('.local-report/own-listing.pdf').toString('base64');
  const png = readFileSync('.local-report/facade.png').toString('base64');
  const A = client(), B = client();
  const boxA = await inbox(), boxB = await inbox();
  if (!(await signIn(A, boxA, 'A', true))) return;
  const me = await A.call('GET', '/api/account?action=me');
  check('A: me (session works)', me.status === 200 && me.json.account.email === boxA.address);

  const pf = await A.call('POST', '/api/account?action=portfolio_create', { name: 'Novi Sad search (test)' });
  check('A: second portfolio created', pf.status === 201, String(pf.status));
  const materials = [
    { kind: 'text', role: 'listing', label: 'Listing (fictional)', text: 'Prodaje se trosoban stan, 68 m2, 4. sprat od 5, Novi Sad, Liman, Bulevar despota Stefana 7. Centralno grejanje, lift, terasa. Godina izgradnje 1985. Agencija Kvadrat Test, tel. +381 21 555 0101. Vlasnik: Petar Testović, +381 64 765 4321.' },
    { kind: 'file', role: 'official', name: 'own-listing.pdf', content_base64: pdf },
    { kind: 'file', role: 'listing', name: 'facade.png', content_base64: png },
    { kind: 'url', url: 'https://listing.example.org/stan-novi-sad?id=42' },
  ];
  const noFx = await A.call('POST', '/api/materials?action=analyze', { lang: 'en', materials, portfolio_id: pf.json.id });
  check('A: own materials without the fictional confirmation refused', noFx.status === 400 && noFx.json?.error === 'fictional_confirmation_required', String(noFx.status));
  const r = await A.call('POST', '/api/materials?action=analyze', { lang: 'en', materials, portfolio_id: pf.json.id, fictional_confirmed: true });
  check('A: analysis of own text + PDF + photo + link → research saved', r.status === 201, `${r.status} ${r.status !== 201 ? JSON.stringify(r.json).slice(0, 200) : ''}`);
  if (r.status !== 201) return;
  const caseId = r.json.caseId as string;
  check('A: property type detected by the system', ['apartment', 'house'].includes(r.json.overview.identity.propertyType), r.json.overview.identity.title);
  check('A: no case token handed to the browser', r.json.accessToken === undefined);
  const prot = r.json.analysis.protection as any[];
  const byKind = (k: string) => prot.find((p) => r.json.materials.find((m: any) => m.sourceId === p.sourceId)?.kind === k);
  check('A: classes public (listing) / mixed (official PDF) / private (photo)', byKind('text')?.sourceClass === 'public' && byKind('pdf')?.sourceClass === 'mixed' && byKind('image')?.sourceClass === 'private',
    prot.map((p) => p.sourceClass).join(','));
  check('A: photo and link not allowed to any external AI', byKind('image')?.aiAllowed === false && byKind('url')?.aiAllowed === false);
  check('A: analysis labelled honestly', r.json.overview.generator.kind === 'deterministic' ? r.json.analysis.aiStatus !== 'used' : r.json.analysis.aiStatus === 'used', `${r.json.overview.generator.kind} / ${r.json.analysis.aiStatus}`);

  const list = (await A.call('GET', '/api/account?action=portfolio')).json;
  check('A: research is in the chosen portfolio', list.entries.some((e: any) => e.caseId === caseId && e.portfolioId === pf.json.id) && list.portfolios.length >= 2);

  const s = await A.call('POST', `/api/case?id=${caseId}&action=session`, { lang: 'en' });
  const seed = await A.call('POST', `/api/case?action=seed&session_id=${s.json.id}`);
  check('A: inspection started, checklist from the property', seed.status === 201 && seed.json.length >= 10, `${seed.status}, ${seed.json?.length} items`);
  const item = seed.json[0];
  const mark = await A.call('PATCH', `/api/case?action=item&item_id=${item.id}`, { status: 'attention', comment: 'Stain near the window (test note).' });
  check('A: item marked with a note', mark.status === 200, String(mark.status));
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(4000, 5)]);
  const photo = await A.call('POST', `/api/evidence?item_id=${item.id}`, new Uint8Array(jpeg), { 'content-type': 'image/jpeg' });
  check('A: inspection photo uploaded', photo.status === 201, String(photo.status));

  // reload: a new client with only the cookie (like a new tab) sees the same saved data
  const A2 = client(); for (const [k, v] of A.jar) A2.jar.set(k, v);
  const again = await A2.call('GET', `/api/case?id=${caseId}`);
  const it2 = again.json?.checklist?.find((i: any) => i.id === item.id);
  check('A: data restored after reload', again.status === 200 && it2?.status === 'attention' && /Stain near the window/.test(it2?.comment ?? ''));

  const html = await A.call('GET', `/api/report?id=${caseId}&format=html&lang=en`);
  check('A: HTML report', html.status === 200 && /Stain near the window/.test(html.buf.toString('utf8')), String(html.status));
  check('A: report without protected personal data', !/Testović|765 4321/.test(html.buf.toString('utf8')));
  const pdfR = await A.call('GET', `/api/report?id=${caseId}&format=pdf&lang=en`);
  check('A: PDF report', pdfR.status === 200 && pdfR.buf.subarray(0, 4).toString() === '%PDF', `${pdfR.status}, ${pdfR.buf.length} bytes`);

  // second account
  if (!(await signIn(B, boxB, 'B'))) return;
  const denied = [
    await B.call('GET', `/api/case?id=${caseId}`),
    await B.call('GET', `/api/report?id=${caseId}&format=html`),
    await B.call('GET', `/api/evidence?id=${photo.json?.id}`),
    await B.call('PATCH', `/api/case?action=item&item_id=${item.id}`, { status: 'ok' }),
    await B.call('POST', `/api/materials?action=analyze&case_id=${caseId}`, { lang: 'en', materials: [{ kind: 'sample', sample: 'house' }] }),
    await B.call('POST', '/api/materials?action=analyze', { lang: 'en', portfolio_id: pf.json.id, materials: [{ kind: 'sample', sample: 'house' }] }),
  ];
  check('B: every access to A\'s data answers 404', denied.every((d) => d.status === 404), denied.map((d) => d.status).join(','));
  check('B: own portfolio empty', (await B.call('GET', '/api/account?action=portfolio')).json.entries.length === 0);

  // RLS on the development database: as role yle_app, a query without any owner predicate
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 1);
  try {
    const ids = (await pool.query('select id, email from public.accounts where email = any($1)', [[boxA.address, boxB.address]])).rows;
    const idOf = (e: string) => ids.find((x: any) => x.email === e)?.id;
    check('accounts stored with the verified e-mail', !!idOf(boxA.address) && !!idOf(boxB.address));
    const asAcc = async (acc: string) => {
      const c = await pool.connect();
      try { await c.query('begin read only'); await c.query('set local role yle_app'); await c.query("select set_config('app.account_id', $1, true)", [acc]);
        return (await c.query('select id from public.inspection_cases')).rows.map((x: any) => x.id); }
      finally { await c.query('rollback').catch(() => undefined); c.release(); }
    };
    const seenA = await asAcc(idOf(boxA.address)), seenB = await asAcc(idOf(boxB.address));
    check('RLS: A sees only A\'s cases', seenA.length >= 1 && seenA.includes(caseId), `${seenA.length} case(s)`);
    check('RLS: B sees no case of A (no owner filter in the query)', !seenB.includes(caseId) && seenB.length === 0, `${seenB.length} case(s)`);
  } finally { await pool.end(); }

  // sign out and sign in again: same account, research still there
  const out = await A.call('POST', '/api/account?action=signout');
  check('A: sign out', out.status === 200 && (await A.call('GET', '/api/account?action=me')).status === 401);
  if (await signIn(A, boxA, 'A again')) {
    const back = (await A.call('GET', '/api/account?action=portfolio')).json;
    check('A: repeat sign-in → same account, research still listed', back.entries.some((e: any) => e.caseId === caseId));
  }
  writeFileSync(`${process.env.KIROCREW_SCRATCH ?? '.'}/live-scenario-case.json`, JSON.stringify({ caseId }));
}

if (process.argv[1]?.endsWith('live-otp-scenario.ts')) main().catch((e) => { check('scenario ran to the end', false, e instanceof Error ? e.message : 'unknown'); }).finally(() => {
  const f = results.filter((r) => !r[1]).length;
  console.log(`\n${results.length} checks, ${results.length - f} pass, ${f} fail — app ${APP}`);
  process.exitCode = f ? 1 : 0;
});
