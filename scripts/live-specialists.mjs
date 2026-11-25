// Live check of the specialists on Production: demo house -> «Analyse» -> wait for the specialist cards.
const APP = process.env.APP_URL || 'https://kiro-property-intelligence.vercel.app';
const call = async (method, path, body, token) => {
  const headers = { origin: APP };
  if (token) headers['x-case-token'] = token;
  if (body !== undefined) headers['content-type'] = 'application/json';
  const t0 = Date.now();
  const r = await fetch(APP + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  let json = null; try { json = await r.json(); } catch { /* none */ }
  return { status: r.status, json, secs: Math.round((Date.now() - t0) / 1000) };
};
let id = process.env.CASE_ID, tok = process.env.CASE_TOKEN;
if (!id) {
  const d = await call('POST', '/api/materials?action=analyze', { materials: [{ kind: 'sample', sample: 'house' }], lang: 'ru', display_lang: 'ru' });
  console.log('demo house', d.status, d.secs + ' s', d.json?.error ?? '');
  if (d.status !== 201) process.exit(1);
  id = d.json.caseId; tok = d.json.accessToken;
  const a = await call('POST', `/api/materials?action=assess&case_id=${id}`, { display_lang: 'ru' }, tok);
  console.log('analyse', a.status, a.secs + ' s', a.json?.error ?? '');
  if (a.status !== 201) process.exit(1);
}
console.log('case', id);
let last = [];
for (let i = 0; i < 40; i++) {
  const s = await call('GET', `/api/case?id=${id}&action=specialists`, undefined, tok);
  last = s.json?.specialists ?? [];
  console.log(`poll ${i}`, s.status, last.map((x) => `${x.specialist}:${x.state}`).join(' ') || '(none)');
  if (last.length && last.every((x) => x.state === 'done' || x.state === 'failed')) break;
  await new Promise((r) => setTimeout(r, 6000));
}
for (const x of last) console.log(`\n[${x.specialist}] ${x.state}\n  why: ${x.reason ?? ''}\n  ${String(x.summary ?? '').slice(0, 300)}`);
console.log(`\nCASE_ID=${id} CASE_TOKEN=${tok}`);
