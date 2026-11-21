// Local demo server on 127.0.0.1 against the Neon `development` branch (guarded by endpoint).
// Run: npm run dev:demo   (reads .env.k002; optional CASE_API_TOKEN there, otherwise an ephemeral one is generated)
import { createServer } from 'node:http';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createNeonPool, NeonPropertyMemoryRepository } from '../modules/storage/neon';
import { rlsPool } from '../modules/storage/rls';
import { NeonCaseRepository, createCaseHandler } from '../modules/inspection-case';
import { EvidenceService, FileEvidenceStorage, NeonEvidenceRepository, createEvidenceHandler } from '../modules/inspection-case/evidence';
import { NeonQuestionRepository, createQuestionsHandler } from '../modules/inspection-case/questions';
import { createTranslationProvider } from '../modules/inspection-case/translation/providers';
import { TranslationService } from '../modules/inspection-case/translation/service';
import { createReportHandler } from '../modules/report';
import { fictionalOnly, renderInspectionPage } from '../modules/inspection-case/ui';
import { assertTestBranch } from './neon-guard';
import { authFromEnv, createAccountHandler } from '../modules/account';
import { createMaterialsHandler, NeonMaterialRepository } from '../modules/materials';
import { createAnalysisProvider } from '../modules/property-intake/openai';

// DB_RLS=on: signed-in requests run as role yle_app (migration 20261120010000, applied on development)
const pool = rlsPool(createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 3), (process.env.DB_RLS ?? '').trim() === 'on');
const repo = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
const token = process.env.CASE_API_TOKEN ?? randomBytes(12).toString('base64url');
const api = createCaseHandler({ apiToken: () => token, repo: () => repo, auth: () => auth });
// Local photos live in a git-ignored folder on this machine (never on Vercel).
const evidenceApi = createEvidenceHandler({
  apiToken: () => token,
  repo: () => repo,
  auth: () => auth,
  service: () => new EvidenceService(new NeonEvidenceRepository(pool), new FileEvidenceStorage('.local-evidence')),
});
const questionRepo = new NeonQuestionRepository(pool);
// Local demo: TRANSLATION_PROVIDER=mock gives visibly marked test translations; real OpenAI needs the full configuration.
const choice = createTranslationProvider();
const translation = new TranslationService(questionRepo, { provider: choice.provider, dailyCharLimit: choice.dailyCharLimit, notConfiguredReason: choice.reason });
const questionsApi = createQuestionsHandler({ apiToken: () => token, cases: () => repo, questions: () => questionRepo, translation: () => translation, auth: () => auth });
const evidenceService = new EvidenceService(new NeonEvidenceRepository(pool), new FileEvidenceStorage('.local-evidence'));
const reportApi = createReportHandler({
  apiToken: () => token, cases: () => repo, questions: () => questionRepo, auth: () => auth,
  readPhoto: () => async (id) => { const r = await evidenceService.read(id); return { bytes: r.bytes, contentType: r.contentType }; },
});
const port = Number(process.env.PORT ?? 3010);
// K-016/K-018 sign-in: Neon Auth email OTP, only with AUTH_ENABLED=true, NEON_AUTH_BASE_URL (Neon Auth enabled on the
// development branch) AND migration 20261119000000 applied there (owner approval). Cookies work over http://127.0.0.1.
const auth = authFromEnv(pool, {
  ...process.env,
  APP_BASE_URL: process.env.APP_BASE_URL ?? `http://127.0.0.1:${port}`,
  AUTH_INSECURE_COOKIE: process.env.AUTH_INSECURE_COOKIE ?? 'true',
});
const accountApi = createAccountHandler({ auth: () => auth, serverSecret: () => token });
// K-017: needs migration 20261119010000; real AI only with the full AI_ANALYSIS_* configuration (owner decision O4).
const aiChoice = createAnalysisProvider();
const materialsApi = createMaterialsHandler({
  apiToken: () => token, fictionalOnly: () => fictionalOnly(), cases: () => repo, materials: () => new NeonMaterialRepository(pool),
  storage: () => new FileEvidenceStorage('.local-evidence'), ai: () => aiChoice, auth: () => auth,
});

createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://x').pathname;
  if (path === '/api/account') return void accountApi(req, res);
  if (path === '/api/materials') return void materialsApi(req, res);
  if (path === '/api/case') return void api(req, res);
  if (path === '/api/report') return void reportApi(req, res);
  if (path === '/api/questions') return void questionsApi(req, res);
  if (path === '/api/evidence') return void evidenceApi(req, res);
  // K-018: self-hosted fonts of the Field Notebook design (on Vercel served from public/ as static files).
  const font = /^\/fonts\/([a-z0-9-]+\.woff2)$/.exec(path);
  if (font && existsSync(join('public/fonts', font[1]))) {
    res.setHeader('content-type', 'font/woff2');
    res.setHeader('cache-control', 'public, max-age=86400');
    return void res.end(readFileSync(join('public/fonts', font[1])));
  }
  if (path === '/' || path === '/api/inspect') {
    res.setHeader('content-type', 'text/html; charset=utf-8');
    return void res.end(renderInspectionPage({ fictionalOnly: fictionalOnly() }));
  }
  res.statusCode = 404;
  res.end('not found');
}).listen(port, '127.0.0.1', () => {
  console.log(`Demo: http://127.0.0.1:${port}/  (development branch only)`);
  console.log(process.env.CASE_API_TOKEN ? 'Server token: CASE_API_TOKEN from .env.k002' : 'Ephemeral server token generated (not printed)');
});
