import { rlsRequestScope } from '../storage/rls';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { isLangCheckViolation, LANG_NOT_READY } from '../storage/lang-check';
import { createHash } from 'node:crypto';
import { canAccessCase, resolvePrincipal, targetPortfolio, type AuthRuntime, type Principal } from '../account/access';
import { UUID_RE } from '../inspection-case/auth';
import { derivedKey, materialKey, type EvidenceStorage } from '../inspection-case/evidence/storage';
import { MASKING_VERSION, type SourceClass } from '../property-intake/privacy';
import { parseLang } from '../inspection-case/profile';
import { NotFoundError, PayloadTooLargeError, RateLimitError, UnsupportedMediaError, ValidationError, type CaseRepository } from '../inspection-case/types';
import { clientAddress, clientKey, sameOrigin } from '../inspection-case/demo';
import { guestPolicy, type GuestPolicy } from './guest';
import { IntakeError } from '../property-intake/service';
import { localizeOverview, parseDisplayLang } from '../property-intake/overview-i18n';
import { AIAnalysisUnavailableError, type AIAnalysisProvider, type EngineerTalk } from '../property-intake/types';
import type { OpenAIAnalysisProvider } from '../property-intake/openai';
import type { CaseEvent } from '../inspection-case/types';
import type { MaterialStore } from './neon';
import { TERMS_VERSION } from './terms';
import { demoEnabled } from '../demo/config';
import { fetchListing, linkRateOk, type ListingResult } from './fetch-listing';
import { startSpecialists } from '../specialists';
import { analyze, prepareMaterials, protectSources, sourcesFromOverview, withAnalysis, type AIGate, type PreparedMaterial } from './pipeline';

export interface MaterialsHandlerDeps {
  /** K-033: reading a pasted listing page (tests inject a fake: no network) */
  fetchListing?: (url: string) => Promise<ListingResult>;
  apiToken: () => string | undefined;
  /** removed by the owner decision K-029 (2026-11-26): real materials are accepted; kept only so old wiring still compiles */
  fictionalOnly?: () => boolean;
  cases: () => CaseRepository;
  materials: () => MaterialStore;
  /** null = no object storage configured: text materials still work, files are refused (503) */
  storage: () => EvidenceStorage | null;
  /** null = AI not configured: the rules provider answers, labelled as such */
  ai: () => { provider: AIAnalysisProvider | null; dailyRuns: number };
  auth?: () => AuthRuntime | null;
  /** K-020 open access; absent = guests enabled with the default limits (GUEST_ACCESS=off turns them off) */
  guest?: () => GuestPolicy;
  now?: () => Date;
  log?: (m: string) => void;
}

// Vercel accepts ~4.5 MB request bodies; base64 files of up to 3 MB fit below this (technical limit, not a business rule).
const MAX_BODY = 4_400_000;

function send(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const declared = Number(req.headers['content-length']);
  if (Number.isFinite(declared) && declared > MAX_BODY) throw new PayloadTooLargeError('request is larger than 4 MB');
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const ch of req) {
    size += (ch as Buffer).length;
    if (size > MAX_BODY) throw new PayloadTooLargeError('request is larger than 4 MB');
    chunks.push(ch as Buffer);
  }
  if (!size) return {};
  try {
    const v = JSON.parse(Buffer.concat(chunks).toString('utf8'));
    if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error();
    return v as Record<string, unknown>;
  } catch { throw new ValidationError('body must be a JSON object'); }
}

/**
 *  POST ?action=analyze            {materials, lang?}   new research: analyse, then create the case in the user's portfolio
 *  POST ?action=analyze&case_id=   {materials?, lang?}  add materials to a case and re-analyse everything collected
 *  GET  ?case_id=                                        list the case's materials (metadata only)
 * materials[i] = {kind:'text', role, label?, text} | {kind:'file', role, name, content_base64} | {kind:'url', url} | {kind:'sample', sample}
 * Auth: Session -> Account -> Portfolio -> Case (K-016), server token, or a legacy case's own token. Foreign cases: 404.
 */
export function createMaterialsHandler(deps: MaterialsHandlerDeps) {
  const log = deps.log ?? ((m: string) => console.error(m));

  /** K-021: a stored photo or PDF of the case, for viewing on the object card. Private: only after the case check. */
  async function sendOriginal(res: ServerResponse, caseId: string, materialId: string | null): Promise<void> {
    const storage = deps.storage();
    const store = deps.materials();
    if (!materialId || !UUID_RE.test(materialId) || !store.originalOf) throw new NotFoundError('not found');
    const o = await store.originalOf(caseId, materialId);
    if (!o || !storage || !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(o.mime ?? '')) throw new NotFoundError('not found');
    const got = await storage.get(o.storageKey);
    if (!got) throw new NotFoundError('not found');
    res.statusCode = 200;
    res.setHeader('content-type', o.mime!);
    res.setHeader('cache-control', 'private, no-store');
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('content-security-policy', "default-src 'none'; img-src 'self' data:; style-src 'unsafe-inline'; sandbox");
    res.setHeader('content-disposition', 'inline');
    res.end(got.bytes);
  }

  /**
   * K-021 call 2: the explicit «Analyse». One AI call over what the case already holds (the facts, the card and the
   * sources as they were given to the AI in call 1 — masked, private ones excluded). Stores the plan (risks, seller
   * questions, directions) as a newer overview and the engineer's talk as case event `analysis.talk`.
   */
  async function assess(req: IncomingMessage, res: ServerResponse, caseId: string, who: Principal, url: URL): Promise<void> {
    const cases = deps.cases();
    const owner = who.signedIn;
    const policy = (deps.guest ?? (() => guestPolicy()))();
    if (who.caseToken && !owner && !who.admin && cases.countEvents && (await cases.countEvents(caseId, 'analysis.talk')) >= policy.limits.draftsPerCase) {
      res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'guest_limit' });
    }
    const body = await readJson(req);
    const clarify = body.clarify === true;
    const lang = parseDisplayLang(body.display_lang) ?? parseDisplayLang(body.lang) ?? 'en';
    const ov = await cases.getOverview(caseId);
    const agg = await cases.getCase(caseId);
    if (!ov || !agg) throw new NotFoundError('not found');
    const ai = deps.ai();
    const provider = ai.provider as (AIAnalysisProvider & { assess?: OpenAIAnalysisProvider['assess']; model?: string }) | null;
    if (!provider || typeof provider.assess !== 'function') return send(res, 503, { error: 'ai_not_configured' });
    const store = deps.materials();
    const d = (deps.now ?? (() => new Date()))();
    const guestCap = !owner && !who.admin && store.guestAiRunsSince
      && (await store.guestAiRunsSince(new Date(d.getTime() - policy.limits.windowMs))) >= policy.limits.aiPerHour;
    if (guestCap || (await store.aiRunsSince(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())))) >= ai.dailyRuns) {
      res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'ai_limit' });
    }
    const facts = {
      property: { title: ov.identity.title, type: ov.identity.propertyType, location: ov.identity.location },
      facts: [...ov.characteristics, ...ov.uncertain].map((x) => ({ text: x.text, status: x.status })),
      contradictions: ov.contradictions.map((c) => c.text), missing: ov.missing.map((m) => m.question), card: ov.ai?.card ?? null,
    };
    const sources = sourcesFromOverview(ov);
    const previousTalk = latestTalk(agg.events);
    const chars = JSON.stringify(facts).length + sources.reduce((n, s) => n + (s.text?.length ?? 0), 0);
    let r;
    try { r = await provider.assess({ facts, sources, previousTalk }, { lang, clarify }); }
    catch (e) {
      if (e instanceof AIAnalysisUnavailableError) {
        await store.recordAiRun({ accountId: owner?.account.id ?? null, caseId, provider: provider.name, model: provider.model ?? null, inputChars: chars, outcome: 'failed' });
        log(`assess failed: ${e.message}`); return send(res, 502, { error: 'ai_failed' });
      }
      throw e;
    }
    await store.recordAiRun({ accountId: owner?.account.id ?? null, caseId, provider: provider.name, model: provider.model ?? null, inputChars: chars, outcome: 'used' });
    const next = { ...ov, schemaVersion: 'overview-v0.2' as const, ai: { ...r.findings, card: ov.ai?.card } };
    await cases.appendOverview(caseId, next);
    await cases.appendEvent(caseId, 'analysis.talk', { talk: r.talk });
    await startSpecialists(cases, caseId, next, r.talk, lang); // K-023: real Kiro agents, once per case; never blocks the talk
    void url;
    return send(res, 201, { talk: r.talk, overview: localizeOverview(next, lang) });
  }

  return rlsRequestScope(async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
    try {
      const admin = deps.apiToken();
      if (!admin) return send(res, 503, { error: 'API is not configured' });
      const auth = deps.auth?.() ?? null;
      const url = new URL(req.url ?? '/', 'https://local.invalid');
      const caseId = url.searchParams.get('case_id');
      const method = req.method ?? 'GET';
      const policy = (deps.guest ?? (() => guestPolicy()))();
      // K-033: read a listing page the buyer pasted (same site only, rate-limited); the result becomes ordinary materials on the
      // buyer's screen and goes through the normal confirmation and analysis. Nothing is stored here.
      if (method === 'POST' && url.searchParams.get('action') === 'fetch_link') {
        if (!sameOrigin(req) || !req.headers.origin) return send(res, 403, { error: 'Cross-site request refused' });
        if (!linkRateOk(clientKey(clientAddress(req), admin))) { res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'link_limit' }); }
        const b = await readJson(req);
        const link = typeof b.url === 'string' ? b.url.trim().slice(0, 1000) : '';
        if (!link) throw new ValidationError('url is required');
        const r = await (deps.fetchListing ?? fetchListing)(link);
        console.error(`link fetch: ${r.outcome}${r.finalUrl ? ' ' + new URL(r.finalUrl).host : ''} images=${r.images?.length ?? 0}`);
        return send(res, 200, r);
      }
      let who = await resolvePrincipal(req, admin, auth);
      // K-020 open access: a new research without any sign-in, from this site only, is a guest research.
      const guest = !who && policy.enabled && method === 'POST' && caseId === null && url.searchParams.get('action') === 'analyze' && sameOrigin(req) && !!req.headers.origin;
      if (guest) who = { admin: false, caseToken: null, signedIn: null };
      if (!who) return send(res, 401, { error: 'Unauthorized' });
      if (caseId !== null) {
        if (!UUID_RE.test(caseId) || !(await canAccessCase(who, caseId, deps.cases(), auth))) throw new NotFoundError('not found');
      }

      if (method === 'GET' && caseId && url.searchParams.get('action') === 'original') return await sendOriginal(res, caseId, url.searchParams.get('material_id'));
      if (method === 'GET' && caseId) return send(res, 200, { materials: await deps.materials().list(caseId) });
      if (method === 'POST' && caseId && url.searchParams.get('action') === 'assess') return await assess(req, res, caseId, who, url);
      if (method !== 'POST' || url.searchParams.get('action') !== 'analyze') return send(res, 405, { error: 'Method or action not allowed' });

      const owner = who.signedIn;
      if (!caseId && !owner && !who.admin && !guest) return send(res, 403, { error: 'A new research requires signing in' });
      const cases0 = deps.cases();
      // K-020: limits for guests are checked BEFORE any AI call (AI budget, mass requests).
      const client = guest ? clientKey(clientAddress(req), admin) : null;
      if (guest) {
        if (!cases0.guestCaseCounts || !cases0.createGuestCase) return send(res, 503, { error: 'guest_unavailable' });
        const n = await cases0.guestCaseCounts(client!, policy.limits.windowMs);
        if (n.mine >= policy.limits.perClient || n.total >= policy.limits.global) { res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'guest_limit' }); }
      }
      if (caseId && who.caseToken && !owner && !who.admin && cases0.countEvents) {
        if ((await cases0.countEvents(caseId, 'intake.analyzed')) >= policy.limits.analysesPerCase) { res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'guest_limit' }); }
      }
      const body = await readJson(req);
      const lang = parseLang(body.lang);
      const shown = parseDisplayLang(body.display_lang); // K-018: display copy only
      // K-038: prepared samples (the demo house and the examples) exist only while the demo mode is on
      if (!demoEnabled() && Array.isArray(body.materials) && (body.materials as Array<Record<string, unknown> | null>).some((m) => !!m && m.kind === 'sample')) return send(res, 403, { error: 'demo_off' });
      const prepared = prepareMaterials(body.materials ?? []);
      // v0.3 rev2 06 §4a (R5): one confirmation for every material, whatever its source: the user may provide it and
      // accepts the processing terms (version recorded). Until O6/O7 are closed (06 §9) the same confirmation also
      // declares the materials fictional (MATERIALS_MODE=fictional_only, a temporary measure). Server-side.
      // K-020: also required from guests whenever they send their own materials (prepared samples are ours).
      const conf = (body.confirmation && typeof body.confirmation === 'object' ? body.confirmation : {}) as { terms_version?: unknown; fictional?: unknown };
      const confirmed = conf.terms_version === TERMS_VERSION;
      const fictional = conf.fictional === true || body.fictional_confirmed === true;
      // K-030 (owner order): a public listing read from a pasted link needs no extra confirmation; the user's own uploads still do.
      const ownMaterials = (body.materials as Array<Record<string, unknown> | null>).some((m) => !!m && m.kind !== 'sample' && m.origin !== 'link');
      // K-021: «Будем уточнять» adds the user's extra information to the case ONCE (server-enforced).
      const clarification = body.clarification === true;
      if (clarification && !caseId) throw new ValidationError('a clarification needs case_id');
      if (clarification && cases0.countEvents && (await cases0.countEvents(caseId!, 'analysis.clarified')) >= 1) return send(res, 409, { error: 'already_clarified' });
      if (!who.admin && ownMaterials && !confirmed) return send(res, 400, { error: 'confirmation_required', terms_version: TERMS_VERSION });
      const storage = deps.storage();
      if (!storage && prepared.some((m) => (m.kind === 'pdf' || m.kind === 'image') && !m.sourceId.startsWith('sample-'))) return send(res, 503, { error: 'storage_unavailable' });

      const cases = deps.cases();
      const previous = caseId ? sourcesFromOverview(await cases.getOverview(caseId)) : [];
      const rows = caseId ? await deps.materials().list(caseId) : [];
      // A source whose text was not sent to an AI is kept in the overview without content; its protected copy
      // (private storage) brings the text back for the next analysis.
      if (caseId && storage) {
        for (const s of previous) {
          if (s.text || s.fields) continue;
          const row = rows.find((r) => r.sourceId === s.id && (r.kind === 'text' || r.kind === 'pdf' || r.kind === 'sample'));
          if (!row) continue;
          const got = await storage.get(derivedKey(caseId, row.id, MASKING_VERSION)).catch(() => null);
          if (got) { const t = got.bytes.toString('utf8'); if (t.startsWith('{')) { try { s.fields = JSON.parse(t); } catch { s.text = t; } } else s.text = t; }
        }
      }
      const known = new Set([...previous.map((s) => s.id), ...rows.map((r) => r.sourceId)]);
      const fresh: PreparedMaterial[] = [];
      for (const m of prepared) if (!known.has(m.sourceId)) { known.add(m.sourceId); fresh.push(m); }
      const sources = [...previous, ...fresh.map((m) => m.source!).filter(Boolean)];
      // D10: class of every source from its material row (earlier ones) or the new material
      const classes = new Map<string, SourceClass>();
      for (const v of rows) classes.set(v.sourceId, v.sourceClass);
      for (const m of fresh) classes.set(m.sourceId, m.sourceClass);
      const portfolioId = owner && !caseId ? targetPortfolio(owner, body.portfolio_id) : null;
      if (owner && !caseId && !portfolioId) throw new NotFoundError('portfolio not found');
      if (!sources.length) throw new ValidationError('add at least one material');

      const ai = deps.ai();
      const now = deps.now ?? (() => new Date());
      const gate: AIGate = {
        provider: ai.provider,
        allow: async () => {
          const d = now();
          // K-020: guest AI calls (no account) also share one hourly cap, so failed or incomplete guest requests stay bounded.
          const store = deps.materials();
          if (!owner && !who!.admin && store.guestAiRunsSince
            && (await store.guestAiRunsSince(new Date(d.getTime() - policy.limits.windowMs))) >= policy.limits.aiPerHour) return false;
          return (await store.aiRunsSince(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())))) < ai.dailyRuns;
        },
        record: (outcome, inputChars, model) => deps.materials().recordAiRun({ accountId: owner?.account.id ?? null, caseId, provider: ai.provider!.name, model, inputChars, outcome }),
      };
      let ran;
      try { ran = await analyze(sources, gate, log, { classes, exactAddressForAI: body.exact_address_for_ai === true, lang: shown ?? lang }); } catch (e) { if (e instanceof IntakeError) throw new ValidationError(e.message); throw e; }
      const result = withAnalysis(ran.result, ran.analysis);
      const sent = new Set(ran.analysis.sent.map((s) => s.sourceId));

      let targetCase = caseId;
      let created: unknown = null;
      if (!targetCase) {
        if (!result.profile) {
          // Type or area unknown: nothing is stored. The user sees what is missing and can add materials.
          return send(res, 422, { error: 'not_enough_information', overview: localizeOverview(result.overview, shown), analysis: ran.analysis, stored: false });
        }
        const c = guest
          ? await cases.createGuestCase!({ profile: result.profile, lang, intake: result, clientKey: client!, limits: policy.limits })
          : await cases.createCase({ profile: result.profile, lang, intake: result }, owner ? { portfolioId: portfolioId! } : undefined);
        const { accessToken, ...rest } = c;
        created = owner ? rest : c; // a portfolio case never hands a token to the browser
        targetCase = c.case.id;
      } else {
        await cases.appendOverview(targetCase, result.overview);
        const older = [...sent].filter((s) => !fresh.some((m) => m.sourceId === s));
        if (older.length) await deps.materials().markSent(targetCase, older);
      }

      // Originals: private object storage only; metadata in Neon. A storage failure is recorded, never hidden.
      for (const m of fresh) {
        let status: 'stored' | 'failed' | 'not_stored' = 'not_stored', key: string | null = null;
        if (m.bytes && storage && m.ext) {
          key = materialKey(targetCase, m.id, m.ext);
          try { await storage.put(key, m.bytes, m.mime ?? 'application/octet-stream'); status = 'stored'; }
          catch (e) { status = 'failed'; log(`material store failed: ${e instanceof Error ? e.message : 'unknown'}`); } // provider error name and HTTP status only
        }
        const prot = ran.analysis.protection?.find((p) => p.sourceId === m.sourceId);
        await deps.materials().insert({
          id: m.id, caseId: targetCase, sourceId: m.sourceId, kind: m.kind, role: m.role, label: m.label, mime: m.mime, sizeBytes: m.bytes?.length ?? null,
          sha256: m.sha256, storageKey: status === 'stored' ? key : null, storageBackend: status === 'stored' ? storage!.backend : null,
          extraction: m.extraction, note: m.note, sentToAI: sent.has(m.sourceId), status,
          sourceClass: m.sourceClass, maskingVersion: MASKING_VERSION, pdStatus: prot?.pdStatus ?? 'blocked', aiAllowed: prot?.aiAllowed ?? false,
        });
        // Protected working copy: private storage, metadata only in Neon (06 §4). Not when there is nothing to protect.
        if (m.source && (m.source.text || m.source.fields)) {
          const p = protectSources([m.source], new Map([[m.sourceId, m.sourceClass]]));
          const s0 = p.sources[0];
          const copy = Buffer.from(s0.text ?? JSON.stringify(s0.fields ?? {}), 'utf8');
          let dkey: string | null = null;
          if (storage) {
            const k = derivedKey(targetCase, m.id, MASKING_VERSION);
            try { await storage.put(k, copy, 'text/plain; charset=utf-8'); dkey = k; } catch (e) { log(`derived copy store failed: ${e instanceof Error ? e.message : 'unknown'}`); }
          }
          await deps.materials().insertDerivative({ materialId: m.id, kind: 'masked_text', storageKey: dkey, sha256: createHash('sha256').update(copy).digest('hex'),
            maskingVersion: MASKING_VERSION, detectors: p.protection[0].counts, aiAllowed: p.protection[0].aiAllowed });
        }
      }
      if (clarification) await cases.appendEvent(targetCase, 'analysis.clarified', { materials: fresh.length });
      const materials = await deps.materials().list(targetCase);
      if (owner && confirmed) await deps.materials().recordConfirmation({ accountId: owner.account.id, caseId: targetCase, termsVersion: TERMS_VERSION, fictional, materials: prepared.length });
      // K-020: a guest has no account row; the confirmation (fact, date, terms version) is kept in the case history.
      else if (!owner && !who.admin && confirmed) await cases.appendEvent(targetCase, 'materials.confirmed', { terms_version: TERMS_VERSION, fictional, materials: prepared.length, own_materials: ownMaterials });
      return send(res, caseId ? 200 : 201, { ...(created ? created as object : {}), caseId: targetCase, overview: localizeOverview(result.overview, shown), analysis: ran.analysis, materials });
    } catch (e) {
      if (e instanceof ValidationError) return send(res, 400, { error: e.message });
      if (e instanceof NotFoundError) return send(res, 404, { error: 'not found' });
      if (e instanceof RateLimitError) { res.setHeader('retry-after', '3600'); return send(res, 429, { error: 'guest_limit' }); }
      if (e instanceof PayloadTooLargeError) return send(res, 413, { error: e.message });
      if (e instanceof UnsupportedMediaError) return send(res, 415, { error: 'unsupported_file', detail: e.message });
      if (isLangCheckViolation(e)) return send(res, 503, LANG_NOT_READY);
      if (e instanceof Error && e.name === 'EndpointBlockedError') return send(res, 503, { error: 'Database endpoint is not allowed in this environment' });
      log(`materials api error: ${e instanceof Error ? e.name : 'unknown'}`); // never content
      return send(res, 500, { error: 'Internal error' });
    }
  });
}

/** K-021: the newest engineer talk of a case (event `analysis.talk`), or null. */
export function latestTalk(events: CaseEvent[]): EngineerTalk | null {
  const ev = [...events].reverse().find((e) => e.eventType === 'analysis.talk');
  const t = ev?.payload?.talk as EngineerTalk | undefined;
  return t && typeof t.summary === 'string' ? t : null;
}
