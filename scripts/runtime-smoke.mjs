// Smoke test of the Kiro Runtime: node scripts/runtime-smoke.mjs <base-url>   (secret from env KIRO_RUNTIME_SECRET)
import { createHmac } from 'node:crypto';
const base = (process.argv[2] || 'http://127.0.0.1:8081').replace(/\/$/, '');
const secret = process.env.KIRO_RUNTIME_SECRET || '';
const sign = (ts, d) => createHmac('sha256', secret).update(`${ts}.${d}`).digest('hex');
const key = 'a'.repeat(40);
async function c(m, p, b) {
  const raw = b ? JSON.stringify(b) : ''; const ts = String(Date.now());
  const r = await fetch(base + p, { method: m, body: b ? raw : undefined, headers: { 'x-ts': ts, 'x-sig': sign(ts, m === 'POST' ? raw : p) } });
  return [r.status, await r.json()];
}
console.log('bad signature ->', (await fetch(base + '/jobs', { method: 'POST', body: '{}', headers: { 'x-ts': String(Date.now()), 'x-sig': '0'.repeat(64) } })).status);
console.log('start ->', await c('POST', '/jobs', { jobKey: key, specialist: 'moisture', lang: 'ru', brief: { title: 'Дом', facts: [{ text: 'Подвал: следы сырости на стенах (фото)', status: 'observed' }, { text: 'Продавец: сырости нет', status: 'reported' }] } }));
console.log('repeat ->', await c('POST', '/jobs', { jobKey: key, specialist: 'moisture', lang: 'ru', brief: {} }));
let r;
for (let i = 0; i < 45; i++) { await new Promise((s) => setTimeout(s, 6000)); r = await c('GET', '/jobs/' + key); if (r[1].state === 'done' || r[1].state === 'failed') break; }
console.log(r[0], r[1].state, r[1].result?.why_called, '|', String(r[1].result?.summary).slice(0, 150));
