import { createServer, type Server } from 'node:http';
import type { Pool } from 'pg';
import { TERMS_VERSION } from '../../../modules/materials/terms';
import type { AddressInfo } from 'node:net';
import { createAccountHandler, NeonAccountRepository, NeonAuthOtpProvider, type AuthRuntime } from '../../../modules/account';
import { createCaseHandler, NeonCaseRepository } from '../../../modules/inspection-case';
import { EvidenceService, MemoryEvidenceStorage, NeonEvidenceRepository, createEvidenceHandler } from '../../../modules/inspection-case/evidence';
import { createQuestionsHandler } from '../../../modules/inspection-case/questions';
import type { QuestionRepository } from '../../../modules/inspection-case/questions/types';
import { createReportHandler } from '../../../modules/report';
import { NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { createCasePool } from '../property-intake/case-pgmem';
import { createMaterialsHandler, NeonMaterialRepository } from '../../../modules/materials';
import { DEFAULT_GUEST_LIMITS, type GuestPolicy } from '../../../modules/materials/guest';
import { OpenAIAnalysisProvider } from '../../../modules/property-intake/openai';
import { startFakeNeonAuth } from './fake-neon-auth';

// Offline world: pg-mem database, real handlers, real NeonAuthOtpProvider talking to a fake of the Neon Auth OTP
// endpoints, in-memory photo store. Not live: no e-mail is sent, no remote database or Neon Auth is touched.
export const SERVER_TOKEN = 'k016-test-server-token';

export async function startWorld(opts: { perClient?: number; perEmail?: number; aiFetch?: typeof fetch; dailyRuns?: number; noStorage?: boolean; questions?: QuestionRepository; pool?: Pool; fictionalOnly?: boolean; guest?: GuestPolicy } = {}) {
  const pool = opts.pool ?? createCasePool();
  const accounts = new NeonAccountRepository(pool);
  const neon = await startFakeNeonAuth();
  const cases = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const storage = new MemoryEvidenceStorage();
  const evidence = new EvidenceService(new NeonEvidenceRepository(pool), storage, { log: () => undefined });
  let base = '';
  const provider = new NeonAuthOtpProvider({
    baseUrl: neon.url, get appOrigin() { return base; }, secureCookie: false,
    sendLimit: { perEmail: opts.perEmail ?? 20, perClient: opts.perClient ?? 50, windowMs: 3600_000 }, now: () => neon.now.ms,
  } as never);
  const auth: AuthRuntime = { provider, accounts, secureCookie: false };
  const questions = opts.questions ?? ({
    caseIdOf: async () => null,
    list: async () => [],
    create: async (caseId: string, q: { text: string }) => ({ id: 'q', caseId, text: q.text }),
  } as unknown as QuestionRepository);
  const materials = new NeonMaterialRepository(pool);
  const logs: string[] = [];
  const aiProvider = opts.aiFetch ? new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: opts.aiFetch }) : null;
  const routes: Record<string, ReturnType<typeof createCaseHandler>> = {
    '/api/materials': createMaterialsHandler({ apiToken: () => SERVER_TOKEN, fictionalOnly: () => !!opts.fictionalOnly, cases: () => cases, materials: () => materials, storage: () => (opts.noStorage ? null : storage),
      ai: () => ({ provider: aiProvider, dailyRuns: opts.dailyRuns ?? 100 }), auth: () => auth, log: (m) => logs.push(m), guest: () => opts.guest ?? { enabled: true, limits: DEFAULT_GUEST_LIMITS } }),
    '/api/account': createAccountHandler({ auth: () => auth, serverSecret: () => SERVER_TOKEN }),
    '/api/case': createCaseHandler({ apiToken: () => SERVER_TOKEN, repo: () => cases, auth: () => auth }),
    '/api/evidence': createEvidenceHandler({ apiToken: () => SERVER_TOKEN, repo: () => cases, service: () => evidence, auth: () => auth }),
    '/api/questions': createQuestionsHandler({ apiToken: () => SERVER_TOKEN, cases: () => cases, questions: () => questions, auth: () => auth }),
    '/api/report': createReportHandler({ apiToken: () => SERVER_TOKEN, cases: () => cases, questions: () => null, ai: () => aiProvider, readPhoto: () => async (id: string) => {
      const r = await evidence.read(id); return { bytes: r.bytes, contentType: r.contentType }; }, auth: () => auth }),
  };
  const server: Server = createServer((req, res) => {
    const h = routes[new URL(req.url ?? '/', 'http://x').pathname];
    if (h) return void h(req, res);
    res.statusCode = 404; res.end();
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    pool, accounts, neon, cases, storage, materials, logs, server, base: () => base,
    close: async () => { await new Promise<void>((r) => server.close(() => r())); await neon.close(); },
  };
}

export type World = Awaited<ReturnType<typeof startWorld>>;

/** A browser-like client with its own cookie jar; sends Origin like a same-site page. */
export function client(w: World) {
  const jar = new Map<string, string>();
  const cookieHeader = () => [...jar].map(([k, v]) => `${k}=${v}`).join('; ');
  const call = async (method: string, path: string, body?: unknown, extra: Record<string, string> = {}) => {
    const headers: Record<string, string> = { origin: w.base(), ...extra };
    if (jar.size) headers.cookie = cookieHeader();
    let payload: BodyInit | undefined;
    if (body instanceof Uint8Array) payload = body as never;
    else if (body !== undefined) {
      headers['content-type'] = 'application/json';
      // The page always sends the user's confirmation (06 §4a); tests that check the refusal pass `confirmation: null`.
      let b = body as Record<string, unknown>;
      if (/action=analyze/.test(path) && b && typeof b === 'object' && !('confirmation' in b)) b = { ...b, confirmation: { terms_version: TERMS_VERSION } };
      payload = JSON.stringify(b);
    }
    const r = await fetch(w.base() + path, { method, headers, body: payload });
    for (const sc of r.headers.getSetCookie()) {
      const [nv, ...attrs] = sc.split(';');
      const i = nv.indexOf('='); const name = nv.slice(0, i).trim(), value = nv.slice(i + 1).trim();
      if (!value || attrs.some((a) => /max-age=0/i.test(a.trim()))) jar.delete(name); else jar.set(name, value);
    }
    const text = await r.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* binary or html */ }
    return { status: r.status, json, text, headers: r.headers };
  };
  return {
    call,
    jar,
    get cookie() { return jar.size ? cookieHeader() : null; },
    setCookie(c: string | null) { jar.clear(); if (c) for (const p of c.split(';')) { const i = p.indexOf('='); if (i > 0) jar.set(p.slice(0, i).trim(), p.slice(i + 1).trim()); } },
    async signIn(email: string) {
      const s = await call('POST', '/api/account?action=send_code', { email });
      if (s.status !== 202) throw new Error('send failed ' + s.status);
      const code = w.neon.inbox.get(email.trim().toLowerCase());
      if (!code) throw new Error('no code delivered');
      return call('POST', '/api/account?action=verify_code', { email, code });
    },
  };
}
