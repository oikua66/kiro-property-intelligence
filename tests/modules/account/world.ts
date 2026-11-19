import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createAccountHandler, EmailLinkAuthProvider, MemoryMailer, NeonAccountRepository, type AuthRuntime } from '../../../modules/account';
import { createCaseHandler, NeonCaseRepository } from '../../../modules/inspection-case';
import { EvidenceService, MemoryEvidenceStorage, NeonEvidenceRepository, createEvidenceHandler } from '../../../modules/inspection-case/evidence';
import { createQuestionsHandler } from '../../../modules/inspection-case/questions';
import type { QuestionRepository } from '../../../modules/inspection-case/questions/types';
import { createReportHandler } from '../../../modules/report';
import { NeonPropertyMemoryRepository } from '../../../modules/storage/neon';
import { createCasePool } from '../property-intake/case-pgmem';
import { createMaterialsHandler, NeonMaterialRepository } from '../../../modules/materials';
import { OpenAIAnalysisProvider } from '../../../modules/property-intake/openai';

// Offline world for K-016: pg-mem database, real handlers, real EmailLinkAuthProvider, in-memory mailer and photo store.
// Not live: no real email is sent, no remote database is touched.
export const SERVER_TOKEN = 'k016-test-server-token';
export const BASE_PLACEHOLDER = 'http://127.0.0.1';

export async function startWorld(opts: { perClient?: number; perEmail?: number; aiFetch?: typeof fetch; dailyRuns?: number; noStorage?: boolean } = {}) {
  const pool = createCasePool();
  const accounts = new NeonAccountRepository(pool);
  const mailer = new MemoryMailer();
  const cases = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const storage = new MemoryEvidenceStorage();
  const evidence = new EvidenceService(new NeonEvidenceRepository(pool), storage, { log: () => undefined });
  let base = '';
  const provider = new EmailLinkAuthProvider(accounts, mailer, {
    get baseUrl() { return base; },
    limits: { perClient: opts.perClient ?? 50, perEmail: opts.perEmail ?? 20 },
  } as never);
  const auth: AuthRuntime = { provider, accounts, secureCookie: false };
  // Questions storage is not part of this world; the handler's access check is what is tested.
  const questions = {
    caseIdOf: async () => null,
    list: async () => [],
    create: async (caseId: string, q: { text: string }) => ({ id: 'q', caseId, text: q.text }),
  } as unknown as QuestionRepository;
  const materials = new NeonMaterialRepository(pool);
  const logs: string[] = [];
  const aiProvider = opts.aiFetch ? new OpenAIAnalysisProvider({ apiKey: 'test-key-not-real', fetchImpl: opts.aiFetch }) : null;
  const routes: Record<string, ReturnType<typeof createCaseHandler>> = {
    '/api/materials': createMaterialsHandler({ apiToken: () => SERVER_TOKEN, cases: () => cases, materials: () => materials, storage: () => (opts.noStorage ? null : storage),
      ai: () => ({ provider: aiProvider, dailyRuns: opts.dailyRuns ?? 100 }), auth: () => auth, log: (m) => logs.push(m) }),
    '/api/account': createAccountHandler({ auth: () => auth, serverSecret: () => SERVER_TOKEN }),
    '/api/case': createCaseHandler({ apiToken: () => SERVER_TOKEN, repo: () => cases, auth: () => auth }),
    '/api/evidence': createEvidenceHandler({ apiToken: () => SERVER_TOKEN, repo: () => cases, service: () => evidence, auth: () => auth }),
    '/api/questions': createQuestionsHandler({ apiToken: () => SERVER_TOKEN, cases: () => cases, questions: () => questions, auth: () => auth }),
    '/api/report': createReportHandler({ apiToken: () => SERVER_TOKEN, cases: () => cases, questions: () => null, readPhoto: () => null, auth: () => auth }),
  };
  const server: Server = createServer((req, res) => {
    const h = routes[new URL(req.url ?? '/', 'http://x').pathname];
    if (h) return void h(req, res);
    res.statusCode = 404; res.end();
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return { pool, accounts, mailer, cases, storage, materials, logs, server, base: () => base, close: () => new Promise<void>((r) => server.close(() => r())) };
}

export type World = Awaited<ReturnType<typeof startWorld>>;

/** A browser-like client with its own cookie jar; sends Origin like a same-site page. */
export function client(w: World) {
  let cookie: string | null = null;
  const call = async (method: string, path: string, body?: unknown, extra: Record<string, string> = {}) => {
    const headers: Record<string, string> = { origin: w.base(), ...extra };
    if (cookie) headers.cookie = cookie;
    let payload: BodyInit | undefined;
    if (body instanceof Uint8Array) payload = body as never;
    else if (body !== undefined) { headers['content-type'] = 'application/json'; payload = JSON.stringify(body); }
    const r = await fetch(w.base() + path, { method, headers, body: payload });
    const set = r.headers.get('set-cookie');
    if (set) { const v = set.split(';')[0]; cookie = v.endsWith('=') ? null : v; }
    const text = await r.text();
    let json: any = null;
    try { json = JSON.parse(text); } catch { /* binary or html */ }
    return { status: r.status, json, text, headers: r.headers };
  };
  return {
    call,
    get cookie() { return cookie; },
    setCookie(c: string | null) { cookie = c; },
    async signIn(email: string) {
      const req = await call('POST', '/api/account?action=request', { email });
      if (req.status !== 202) throw new Error('request failed ' + req.status);
      const link = w.mailer.lastLinkFor(email.trim().toLowerCase());
      if (!link) throw new Error('no link sent');
      const token = link.split('#signin=')[1];
      return call('POST', '/api/account?action=complete', { token });
    },
  };
}
