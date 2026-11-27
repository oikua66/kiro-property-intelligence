import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { throughFirstScreens } from '../flow-helper';
import { renderInspectionPage } from '../../../modules/inspection-case/ui';

// K-016 AC12 / K-018 implementation, offline: the real page script in jsdom with a fake /api/account, /api/materials and
// /api/case (no server, no e-mail). Sign-in is an e-mail + 6-digit code (Neon Auth email OTP); there are no sign-in links.
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const CASE = '11111111-1111-4111-8111-111111111111';
const SESSION = '55555555-5555-4555-8555-555555555555';
const PF_MAIN = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const PF_WORK = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const CODE = '482913';
const OVERVIEW = {
  schemaVersion: 'overview-v0.2', generatedAt: '2026-11-19T00:00:00Z', generator: { provider: 'deterministic-rules', kind: 'deterministic', version: 'x' },
  identity: { title: 'House, 160 m², Novi Sad', propertyType: 'house', subtype: null, location: 'Novi Sad', status: 'reported', citations: [] },
  characteristics: [], uncertain: [], contradictions: [], missing: [], focusAreas: [], nextActions: [], sources: [], unsupportedInputs: [], disclaimer: 'Preliminary.',
  analysis: {
    provider: 'deterministic-rules', kind: 'deterministic', model: null, aiStatus: 'blocked_privacy', maskingVersion: 'mask-v0.2', masked: {}, sent: [], notSent: [],
    protection: [{ sourceId: 'text-1', sourceClass: 'private', pdStatus: 'blocked', aiAllowed: false, reasons: ['private_material'] }],
    addressForAI: 'withheld',
  },
};

function page(opts: { me: 'in' | 'out' | 'off'; portfolios?: number; lang?: string; landing?: boolean; script?: string }) {
  const calls: Array<{ url: string; method: string; body: any; headers: Headers }> = [];
  let signedIn = opts.me === 'in';
  let tries = 0;
  const entries: any[] = [];
  const portfolios = [{ id: PF_MAIN, name: '', isDefault: true, createdAt: '' }];
  if ((opts.portfolios ?? 1) > 1) portfolios.push({ id: PF_WORK, name: 'Work', isDefault: false, createdAt: '' });
  const agg = { case: { id: CASE, propertyId: 'p', status: 'open', lang: 'en', profile: { type: 'house' }, version: 1 }, propertyRecord: null,
    sessions: [{ id: SESSION, caseId: CASE, status: 'active', lang: 'en', startedAt: '', endedAt: null }], checklist: [], evidence: [], events: [] };
  const me = () => ({ account: { email: 'anna.test@example.org', lang: opts.lang ?? 'en', emailVerified: true, createdAt: '2026-11-19T00:00:00Z' }, portfolio: { id: PF_MAIN, createdAt: '' }, portfolios });
  const dom = new JSDOM(renderInspectionPage({ accountsUi: true }), { // account mode (ACCOUNTS_UI=on; hidden in the K-020 demo version)
    url: 'http://page.local/', runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) { if (!opts.landing) w.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started unless the landing is tested

      w.alert = () => undefined; w.scrollTo = () => undefined; w.confirm = () => true;
      w.localStorage.setItem('yle.v1', JSON.stringify({ lang: opts.lang ?? 'en', ...(opts.script ? { uiScript: opts.script } : {}) }));
      w.localStorage.setItem('yle.splash', '1');
      w.fetch = async (u: string, o: RequestInit = {}) => {
        const method = o.method ?? 'GET';
        const body = o.body ? JSON.parse(String(o.body)) : null;
        calls.push({ url: u, method, body, headers: new Headers(o.headers as any) });
        const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'content-type': 'application/json' } });
        if (u.startsWith('/api/account')) {
          if (opts.me === 'off') return json({ error: 'sign_in_not_available' }, 503);
          const action = new URL(u, 'http://x').searchParams.get('action');
          if (action === 'send_code') { tries = 0; return json({ status: 'sent' }, 202); }
          if (action === 'verify_code') {
            if (body.code === '000000') return json({ error: 'code_expired' }, 400);
            if (body.code !== CODE) { tries++; return json({ error: tries >= 3 ? 'too_many_attempts' : 'code_invalid' }, tries >= 3 ? 429 : 400); }
            signedIn = true; return json(me());
          }
          if (action === 'signout') { signedIn = false; return json({ status: 'signed_out' }); }
          if (!signedIn) return json({ error: 'not_signed_in' }, 401);
          if (action === 'me') return json(me());
          if (action === 'portfolio') return json({ entries, portfolios });
          if (action === 'portfolio_create') { const p = { id: PF_WORK, name: body.name, isDefault: false, createdAt: '' }; portfolios.push(p); return json(p, 201); }
          return json({}, 404);
        }
        if (u.startsWith('/api/questions')) return json([]);
        if (u.includes('action=assess')) return json({ talk: { summary: 'I looked at it.', liked: [], doubts: [], unknown: [], kit: [], cleared: [], clarified: false }, overview: OVERVIEW }, 201);
        if (method === 'GET' && u.startsWith('/api/materials?case_id=')) return json({ materials: [] });
        if (u.startsWith('/api/materials')) {
          entries.push({ id: 'e1', portfolioId: body.portfolio_id ?? PF_MAIN, caseId: CASE, propertyId: 'p', createdAt: '2026-11-19T00:00:00Z', status: 'open', lang: 'en', summary: { type: 'house', area: 160, city: 'Novi Sad' } });
          return json({ ...agg, caseId: CASE, overview: OVERVIEW, analysis: OVERVIEW.analysis, materials: [] }, 201);
        }
        if (u.startsWith('/api/case')) {
          if (u.includes('action=overview')) return json({}, 404);
          return json(agg);
        }
        return json({}, 404);
      };
    },
  });
  const d = dom.window.document, w = dom.window as any;
  const until = async (fn: () => boolean, label: string) => { const t = Date.now(); while (Date.now() - t < 4000) { if (fn()) return; await sleep(15); } throw new Error('timeout ' + label + ': ' + d.body.textContent?.slice(0, 300)); };
  const submit = (sel: string) => (d.querySelector(sel) as HTMLFormElement).dispatchEvent(new w.Event('submit', { cancelable: true }));
  const typeIn = (sel: string, v: string) => { (d.querySelector(sel) as HTMLInputElement).value = v; };
  // K-020: sign-in is optional; a signed-out visitor opens it from the start screen.
  const toSignIn = async () => { await until(() => !!d.querySelector('[data-start=signin]'), 'sign-in link'); (d.querySelector('[data-start=signin]') as HTMLElement).click(); };
  return { d, w, calls, until, submit, typeIn, toSignIn };
}

test('OTP sign-in: e-mail, then a 6-digit code field; wrong, expired and too many attempts are shown; right code opens the portfolio', async () => {
  const p = page({ me: 'out' });
  await p.toSignIn();
  await p.until(() => !!p.d.querySelector('[data-acct=signin]'), 'sign-in form');
  assert.equal(p.d.querySelectorAll('input[type=password]').length, 0);
  assert.equal(p.d.querySelectorAll('[data-demo]').length, 0, 'no demo start (Q1)');
  assert.doesNotMatch(p.d.getElementById('app')!.textContent!, /CASE_API_TOKEN|token|link/i, 'no tokens, no sign-in links');
  p.typeIn('[data-acct=email]', 'not-an-email'); p.submit('[data-acct=signin]');
  await p.until(() => /check the email address/.test(p.d.getElementById("app")!.textContent!), 'bad email');
  assert.equal(p.calls.filter((c) => c.url.includes('send_code')).length, 0, 'invalid e-mail is not sent');
  p.typeIn('[data-acct=email]', 'anna.test@example.org'); p.submit('[data-acct=signin]');
  await p.until(() => !!p.d.querySelector('[data-acct=code]'), 'code field');
  assert.deepEqual(p.calls.find((c) => c.url === '/api/account?action=send_code')!.body, { email: 'anna.test@example.org', lang: 'en' });
  const code = p.d.querySelector('[data-acct=code]') as HTMLInputElement;
  assert.equal(code.getAttribute('inputmode'), 'numeric');
  assert.equal(code.getAttribute('autocomplete'), 'one-time-code');
  assert.equal(code.getAttribute('maxlength'), '6');
  assert.ok((p.d.querySelector('[data-acct=resend]') as HTMLButtonElement).disabled, 'resend has a cooldown');
  p.typeIn('[data-acct=code]', '12ab'); p.submit('[data-acct=verify]');
  await p.until(() => /Enter the 6 digits/.test(p.d.getElementById("app")!.textContent!), 'shape check');
  assert.equal(p.calls.filter((c) => c.url.includes('verify_code')).length, 0, 'malformed code is not sent');
  p.typeIn('[data-acct=code]', '111111'); p.submit('[data-acct=verify]');
  await p.until(() => /The code is wrong/.test(p.d.getElementById("app")!.textContent!), 'wrong code');
  p.typeIn('[data-acct=code]', '000000'); p.submit('[data-acct=verify]');
  await p.until(() => /The code has expired/.test(p.d.getElementById("app")!.textContent!), 'expired code');
  assert.equal((p.d.querySelector('[data-acct=resend]') as HTMLButtonElement).disabled, false, 'expired: resend at once');
  (p.d.querySelector('[data-acct=resend]') as HTMLElement).click();
  await p.until(() => p.calls.filter((c) => c.url.includes('send_code')).length === 2 && !!p.d.querySelector('[data-acct=code]'), 'resend');
  p.typeIn('[data-acct=code]', ' 482 913 '); p.submit('[data-acct=verify]');
  await p.until(() => !!p.d.querySelector('[data-new=research]'), 'portfolio');
  const v = p.calls.filter((c) => c.url === '/api/account?action=verify_code').at(-1)!;
  assert.deepEqual(v.body, { email: 'anna.test@example.org', code: CODE, lang: 'en' });
  assert.match(p.d.getElementById("app")!.textContent!, /My properties/);
  assert.doesNotMatch(p.w.localStorage.getItem('yle.v1'), /482913|"token":"[^"]/, 'neither the code nor a token is stored');
});

test('OTP: three wrong codes → too many attempts, a new code is needed', async () => {
  const p = page({ me: 'out' });
  await p.toSignIn();
  await p.until(() => !!p.d.querySelector('[data-acct=signin]'), 'form');
  p.typeIn('[data-acct=email]', 'anna.test@example.org'); p.submit('[data-acct=signin]');
  await p.until(() => !!p.d.querySelector('[data-acct=code]'), 'code field');
  for (let i = 0; i < 3; i++) { p.typeIn('[data-acct=code]', '11111' + i); p.submit('[data-acct=verify]'); await sleep(60); }
  await p.until(() => /Too many wrong attempts/.test(p.d.getElementById("app")!.textContent!), 'too many');
  assert.equal((p.d.querySelector('[data-acct=resend]') as HTMLButtonElement).disabled, false);
});

test('OTP texts exist in RU, SR, HE (no link wording)', async () => {
  for (const [lang, re] of [['ru', /шестизначный код/], ['sr', /šestocifreni kod/], ['he', /קוד בן 6 ספרות/]] as const) {
    const p = page({ me: 'out', lang });
    await p.toSignIn();
    await p.until(() => !!p.d.querySelector('[data-acct=signin]'), 'form ' + lang);
    assert.match(p.d.getElementById("app")!.textContent!, re, lang);
    assert.doesNotMatch(p.d.getElementById("app")!.textContent!, /ссылк|link za prijavu|קישור כניסה/, lang + ': no sign-in link texts');
  }
});

test('several portfolios: filter, create, and the new research goes to the chosen portfolio; private mark is sent, the exact address is never sent (K-030: automatic minimization)', async () => {
  const p = page({ me: 'in', portfolios: 1 });
  await p.until(() => !!p.d.querySelector('[data-pf=new]'), 'portfolio');
  p.typeIn('[data-pf=name]', 'Work');
  (p.d.querySelector('[data-pf=create]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-pf=select]'), 'portfolio picker after create');
  assert.deepEqual(p.calls.find((c) => c.url.includes('portfolio_create'))!.body, { name: 'Work' });
  (p.d.querySelector('[data-new=research]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-m=portfolio]'), 'research with portfolio picker');
  assert.equal((p.d.querySelector('[data-m=portfolio]') as HTMLSelectElement).value, PF_WORK, 'the new portfolio is preselected');
  assert.match(p.d.querySelector('[data-m=image-note]')!.textContent!, /The AI reads them/, 'v0.3 rev2: photos go to the AI');
  p.typeIn('[data-m=text]', 'Seller note: house 160 m2 in Novi Sad.');
  (p.d.querySelector('[data-m=text-private]') as HTMLInputElement).checked = true;
  (p.d.querySelector('[data-m=add-text]') as HTMLElement).click();
  await p.until(() => /private/.test(p.d.querySelector('[data-m=list]')!.textContent!), 'private tag');
  assert.equal(p.d.querySelector('[data-m=exact-address]'), null, 'K-030: no exact-address box');
  assert.equal(p.d.querySelector('[data-m=terms-version]'), null, 'K-030: no terms id on screen');
  const cf = p.d.querySelector('[data-m=confirm]') as HTMLInputElement; cf.checked = true; cf.dispatchEvent(new p.w.Event('change'));
  (p.d.querySelector('[data-m=run]') as HTMLElement).click();
  await throughFirstScreens(p.d, p.until); // K-021 first screens
  await p.until(() => !!p.d.querySelector('[data-ov=protection]'), 'overview with protection');
  const a = p.calls.find((c) => c.url === '/api/materials?action=analyze')!;
  assert.equal(a.body.portfolio_id, PF_WORK);
  assert.equal(a.body.exact_address_for_ai, undefined);
  assert.equal(a.body.materials[0].private, true);
  assert.match(p.d.querySelector('[data-ov=analysis]')!.textContent!, /No material can be sent to the AI safely/);
  assert.equal(p.d.querySelector('[data-src="text-1"]')!.getAttribute('data-ai'), 'not_sent');
  assert.match(p.d.querySelector('[data-src="text-1"]')!.textContent!, /private, not sent to the AI/);
});

test('K-020/K-031: Serbian script is part of the language choice; the header switch stays on every screen', async () => {
  const p = page({ me: 'in', lang: 'sr', landing: true });
  await p.until(() => !!p.d.querySelector('[data-ln=langs]') && !!p.d.querySelector('[data-start=account]'), 'landing with the account entry');
  const g = p.d.querySelector('[data-ln=langs]')!;
  assert.equal(g.getAttribute('role'), 'radiogroup');
  assert.equal(p.d.querySelectorAll('[data-ln-lang]').length, 5, 'RU, SR Latin, SR Cyrillic, EN, HE');
  assert.match(g.textContent!, /Srpski — latinica/); assert.match(g.textContent!, /Српски — ћирилица/, 'option labels stay in their own script');
  (p.d.querySelector('[data-ln-lang=sr-cyr]') as HTMLElement).click();
  await p.until(() => p.d.querySelector('[data-ln-lang=sr-cyr]')!.getAttribute('aria-checked') === 'true', 'cyrillic chosen');
  assert.match(p.d.querySelector('[data-ln=hello]')!.textContent!, /Сазнајте шта купујете/, 'K-041: greeting in Cyrillic (approved text)');
  (p.d.querySelector('[data-start=account]') as HTMLElement).click();
  await p.until(() => /Моје некретнине/.test(p.d.querySelector('main')!.textContent!), 'cyrillic portfolio');
  assert.match(p.d.getElementById("app")!.textContent!, /anna\.test@example\.org/, 'e-mail is not transliterated');
  assert.equal(p.d.querySelectorAll('header [data-ln-lang]').length, 5, 'K-031: the header switch stays inside the visit');
  assert.equal(p.w.sessionStorage.getItem('yle.session'), 'sr-cyr');
  assert.ok(p.calls.some((c) => c.url === '/api/account?action=profile' && c.method === 'PATCH' && c.body.lang === 'sr'), 'the visit language is saved to the account');
  for (const l of ['ru', 'en', 'he']) {
    const q = page({ me: 'in', lang: l, landing: true });
    await q.until(() => !!q.d.querySelector('[data-start=account]'), l + ' landing');
    (q.d.querySelector('[data-start=account]') as HTMLElement).click();
    await q.until(() => !!q.d.querySelector('[data-new=research]'), l + ' portfolio');
    assert.equal(q.d.documentElement.dir, l === 'he' ? 'rtl' : 'ltr', l + ': direction');
    assert.equal(q.d.querySelectorAll('[data-script],[data-lang]').length, 0, l + ': no switch');
  }
});

test('account panel: export, deletion request and sign-out back to the open welcome page (K-020)', async () => {
  const p = page({ me: 'in' });
  await p.until(() => !!p.d.querySelector('[data-acct=account]'), 'portfolio');
  (p.d.querySelector('[data-acct=account]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-acct=panel]'), 'panel');
  (p.d.querySelector('[data-acct=delete]') as HTMLElement).click();
  await p.until(() => p.calls.some((c) => c.url === '/api/account?action=delete_request'), 'deletion request');
  (p.d.querySelector('[data-acct=signout]') as HTMLElement).click();
  await p.until(() => !!p.d.querySelector('[data-ln=langs]') && !!p.d.querySelector('[data-start=signin]'), 'signed out: landing with sign-in');
  assert.ok(p.calls.some((c) => c.url === '/api/account?action=signout' && c.method === 'POST'));
  assert.equal(p.w.sessionStorage.getItem('yle.session'), null, 'a new visit: language can be chosen again');
});

// K-018 rework 3 (KCF-001): one research screen without a type choice when sign-in is not available here.
test('sign-in not available here (503): the one research screen, no demo buttons', async () => {
  const p = page({ me: 'off' });
  await p.until(() => p.calls.some((c) => c.url.startsWith('/api/account')), 'probe');
  await sleep(30);
  assert.equal(p.d.querySelectorAll('[data-demo]').length, 0, 'no demo buttons');
  // K-041: the start view is the presentation page; «Check my own property» opens the one research screen
  (p.d.querySelector('[data-start=own]') as HTMLElement).click();
  assert.ok(p.d.querySelector('[data-m=run]'), 'research screen');
  assert.equal(p.d.querySelector('[data-acct=signin]'), null);
});
