import { createHash, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import type { NeonPropertyMemoryRepository } from '../storage/neon';
import { RULES_VERSION, generateAdaptiveChecklist } from './checklist-rules';
import { enrichPropertyRecord, type IntakeResult } from '../property-intake/service';
import type { FreeOverview } from '../property-intake/types';
import { buildPropertyRecord, parseChecklistStatus, parseLang, parseProfile, patchPropertyRecord } from './profile';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type CaseAggregate,
  type CaseChecklistItem,
  type CaseEvent,
  type CaseRepository,
  type CreatedCase,
  type DemoLimits,
  RateLimitError,
  type ChecklistStatus,
  type InspectionCase,
  type InspectionEvidence,
  type InspectionSession,
  type Lang,
  type NewChecklistItem,
  type PropertyProfile,
} from './types';

/** Fixed advisory-lock key for demo case creation. */
const DEMO_LOCK_KEY = 70120012;
const iso = (v: unknown): string => (v instanceof Date ? v.toISOString() : String(v));

const mapCase = (r: any): InspectionCase => ({
  id: String(r.id), propertyId: String(r.property_id), status: r.status, lang: r.lang,
  profile: r.profile as PropertyProfile, version: Number(r.version), createdAt: iso(r.created_at), updatedAt: iso(r.updated_at),
});
const mapSession = (r: any): InspectionSession => ({
  id: String(r.id), caseId: String(r.case_id), status: r.status, lang: r.lang,
  startedAt: iso(r.started_at), endedAt: r.ended_at ? iso(r.ended_at) : null,
});
const mapItem = (r: any): CaseChecklistItem => ({
  id: String(r.id), caseId: String(r.case_id), sessionId: String(r.session_id), code: String(r.code),
  section: String(r.section), title: String(r.title), guidance: String(r.guidance), element: String(r.element),
  titleI18n: r.title_i18n, guidanceI18n: r.guidance_i18n, basis: r.basis, sourceRule: String(r.source_rule),
  status: r.status, comment: String(r.comment), updatedAt: iso(r.updated_at),
});
const mapEvidence = (r: any): InspectionEvidence => ({
  id: String(r.id), caseId: String(r.case_id), itemId: r.item_id ? String(r.item_id) : null, kind: r.kind,
  mimeType: r.mime_type, sizeBytes: r.size_bytes === null ? null : Number(r.size_bytes), sha256: r.sha256,
  capturedAt: iso(r.captured_at), status: r.status,
});
const mapEvent = (r: any): CaseEvent => ({
  id: String(r.id), caseId: String(r.case_id), eventType: String(r.event_type),
  payload: (r.payload ?? {}) as Record<string, unknown>, createdAt: iso(r.created_at),
});

/** Inspection Case repository over Neon. Property data goes only through PropertyMemoryRepository (M3). */
export class NeonCaseRepository implements CaseRepository {
  constructor(private readonly pool: Pool, private readonly properties: NeonPropertyMemoryRepository) {}

  private static hash(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  async createCase(input: { profile: PropertyProfile; lang?: Lang; intake?: IntakeResult }, owner?: { portfolioId: string }): Promise<CreatedCase> {
    return this.insertCase(input, null, owner?.portfolioId ?? null);
  }

  async createDemoCase(input: { profile: PropertyProfile; lang?: Lang; intake: IntakeResult; fixture: string; clientKey: string; limits: DemoLimits }): Promise<CreatedCase> {
    return this.insertCase(input, { origin: 'demo', fixture: input.fixture, clientKey: input.clientKey, limits: input.limits }, null);
  }

  /** K-020: a guest research (no portfolio). Same lock and limits as the demo, counted separately (origin guest). */
  async createGuestCase(input: { profile: PropertyProfile; lang?: Lang; intake: IntakeResult; clientKey: string; limits: DemoLimits }): Promise<CreatedCase> {
    return this.insertCase(input, { origin: 'guest', clientKey: input.clientKey, limits: input.limits }, null);
  }

  /** K-020: guest cases created in the window (by this client, and in total). Read before any AI call. */
  async guestCaseCounts(clientKey: string, windowMs: number): Promise<{ mine: number; total: number }> {
    const since = new Date(Date.now() - windowMs).toISOString();
    const { rows } = await this.pool.query(
      `select count(*) as total, coalesce(sum(case when payload->>'client' = $2 then 1 else 0 end), 0) as mine
         from public.case_events where event_type = 'case.created' and payload->>'origin' = 'guest' and created_at >= $1`,
      [since, clientKey],
    );
    return { mine: Number(rows[0].mine), total: Number(rows[0].total) };
  }

  /** K-020: number of events of one type in a case (guest per-case limits). */
  async countEvents(caseId: string, type: string): Promise<number> {
    const { rows } = await this.pool.query('select count(*) as n from public.case_events where case_id = $1 and event_type = $2', [caseId, type]);
    return Number(rows[0].n);
  }

  async countEventsSince(type: string, since: Date): Promise<number> {
    const { rows } = await this.pool.query('select count(*) as n from public.case_events where event_type = $1 and created_at >= $2', [type, since]);
    return Number(rows[0].n);
  }

  private async insertCase(
    input: { profile: PropertyProfile; lang?: Lang; intake?: IntakeResult },
    demo: { origin: 'demo' | 'guest'; fixture?: string; clientKey: string; limits: DemoLimits } | null,
    portfolioId: string | null,
  ): Promise<CreatedCase> {
    const profile = parseProfile(input.profile);
    const lang = parseLang(input.lang);
    const caseId = randomUUID();
    const accessToken = randomBytes(24).toString('base64url');
    // One transaction: property (M3 record + snapshot + event) and case rows commit together or not at all.
    await this.properties.tx(async (c) => {
      // K-018 RLS: a signed-in transaction may create this one new case (policy app_case_visible reads app.new_case).
      await c.query("select set_config('app.new_case', $1, true)", [caseId]);
      if (demo) {
        // Serialise demo creation so parallel requests cannot exceed the limits; counted from case events (no new table).
        await c.query('select pg_advisory_xact_lock($1::bigint)', [DEMO_LOCK_KEY]);
        const since = new Date(Date.now() - demo.limits.windowMs).toISOString();
        const n = await c.query(
          `select count(*) as total,
                  coalesce(sum(case when payload->>'client' = $2 then 1 else 0 end), 0) as mine
             from public.case_events
            where event_type = 'case.created' and payload->>'origin' = $3 and created_at >= $1`,
          [since, demo.clientKey, demo.origin],
        );
        if (Number(n.rows[0].mine) >= demo.limits.perClient) throw new RateLimitError(`too many ${demo.origin} cases from this client, try again later`);
        if (Number(n.rows[0].total) >= demo.limits.global) throw new RateLimitError(`${demo.origin} is busy, try again later`);
      }
      const intake = input.intake;
      const base = buildPropertyRecord(caseId, profile);
      const propertyId = await this.properties.createIn(c, {
        schemaVersion: '0.1',
        record: intake ? enrichPropertyRecord(base, intake) : base,
        // Every intake source is kept verbatim with its extraction status (M3 property_sources).
        sources: intake
          ? intake.sources.map((s) => ({
            sourceType: s.kind, sourceName: s.label, externalId: `case-${caseId}:${s.id}`, sourceUrl: s.kind === 'url' ? s.reference : null,
            rawPayload: { source_id: s.id, original: s.original, extraction: s.extraction, extracted_fields: s.extractedFields, notes: s.notes, lang: s.lang, reference: s.reference },
          }))
          : [{ sourceType: 'manual_intake', sourceName: 'Inspection Case profile', externalId: `case-${caseId}` }],
        // Contradictions are retained, never overwritten (M3 property_conflicts).
        conflicts: intake?.understanding.contradictions.map((x) => ({ fieldPath: `property.${x.field}`, claims: x.claims })) ?? [],
        reason: intake ? 'inspection_case_created_from_intake' : 'inspection_case_created',
      });
      await c.query(
        'insert into public.inspection_cases(id, property_id, lang, profile, access_hash) values ($1,$2,$3,$4::jsonb,$5)',
        [caseId, propertyId, lang, JSON.stringify(profile), NeonCaseRepository.hash(accessToken)],
      );
      // K-016: the case enters the owner's private portfolio in the same transaction (table from migration 20261119000000).
      if (portfolioId) {
        await c.query('insert into public.portfolio_entries(portfolio_id, case_id, property_id) values ($1,$2,$3)', [portfolioId, caseId, propertyId]);
      }
      await this.event(c, caseId, 'case.created', demo
        ? { property_id: propertyId, lang, origin: demo.origin, ...(demo.fixture ? { fixture: demo.fixture } : {}), client: demo.clientKey }
        : { property_id: propertyId, lang });
      if (intake) await this.event(c, caseId, 'intake.analyzed', { overview: intake.overview });
    });
    return { ...(await this.getCase(caseId))!, accessToken };
  }

  async getOverview(caseId: string): Promise<FreeOverview | null> {
    const { rows } = await this.pool.query(
      "select payload from public.case_events where case_id = $1 and event_type = 'intake.analyzed' order by created_at desc, id desc limit 1",
      [caseId],
    );
    return rows[0] ? (rows[0].payload.overview as FreeOverview) : null;
  }

  async verifyAccess(caseId: string, token: string): Promise<boolean> {
    const { rows } = await this.pool.query('select access_hash from public.inspection_cases where id = $1', [caseId]);
    const stored = rows[0]?.access_hash as string | null | undefined;
    if (!stored) return false;
    const a = Buffer.from(stored), b = Buffer.from(NeonCaseRepository.hash(token));
    return a.length === b.length && timingSafeEqual(a, b);
  }

  async caseIdOf(ref: { sessionId?: string; itemId?: string; evidenceId?: string }): Promise<string | null> {
    const q = ref.sessionId
      ? ['select case_id from public.inspection_sessions where id = $1', ref.sessionId]
      : ref.itemId
        ? ['select case_id from public.case_checklist_items where id = $1', ref.itemId]
        : ref.evidenceId
          ? ['select case_id from public.inspection_evidence where id = $1', ref.evidenceId]
          : null;
    if (!q) return null;
    const { rows } = await this.pool.query(q[0], [q[1]]);
    return rows[0] ? String(rows[0].case_id) : null;
  }

  async getCase(caseId: string): Promise<CaseAggregate | null> {
    const cr = await this.pool.query('select * from public.inspection_cases where id = $1', [caseId]);
    if (!cr.rowCount) return null;
    const c = mapCase(cr.rows[0]);
    const [s, i, e, rec, ev] = await Promise.all([
      this.pool.query('select * from public.inspection_sessions where case_id = $1 order by started_at, id', [caseId]),
      this.pool.query('select * from public.case_checklist_items where case_id = $1 order by created_at, code', [caseId]),
      this.pool.query('select * from public.case_events where case_id = $1 order by created_at, id', [caseId]),
      this.properties.get(c.propertyId),
      this.pool.query("select * from public.inspection_evidence where case_id = $1 and status = 'stored' order by captured_at, id", [caseId]),
    ]);
    return { case: c, propertyRecord: rec, sessions: s.rows.map(mapSession), checklist: i.rows.map(mapItem), evidence: ev.rows.map(mapEvidence), events: e.rows.map(mapEvent) };
  }

  async updateProfile(caseId: string, patch: Partial<PropertyProfile>, expectedVersion?: number): Promise<CaseAggregate> {
    parseProfile(patch, true);
    await this.properties.tx(async (c) => {
      const cur = await c.query('select * from public.inspection_cases where id = $1 for update', [caseId]);
      if (!cur.rowCount) throw new NotFoundError('case not found');
      const current = mapCase(cur.rows[0]);
      const version = expectedVersion ?? current.version;
      if (version !== current.version) throw new ConflictError('case was changed by someone else (version mismatch)');
      const merged = parseProfile({ ...current.profile, ...patch });
      await c.query('update public.inspection_cases set profile = $2::jsonb, version = version + 1 where id = $1', [caseId, JSON.stringify(merged)]);
      await this.event(c, caseId, 'case.profile_updated', { fields: Object.keys(patch), from_version: version });
      // M3 keeps the previous record as a snapshot; old claims are never overwritten silently.
      const old = await this.properties.getIn(c, current.propertyId);
      const record = patchPropertyRecord(old ?? buildPropertyRecord(caseId, merged), merged);
      await this.properties.updateIn(c, { propertyId: current.propertyId, schemaVersion: '0.1', record, reason: 'inspection_case_profile_updated' });
    });
    return (await this.getCase(caseId))!;
  }

  async startSession(caseId: string, lang?: Lang): Promise<InspectionSession> {
    return this.tx(async (c) => {
      const cr = await c.query('select lang from public.inspection_cases where id = $1 for update', [caseId]);
      if (!cr.rowCount) throw new NotFoundError('case not found');
      const l = parseLang(lang, cr.rows[0].lang);
      const { rows } = await c.query('insert into public.inspection_sessions(case_id, lang) values ($1,$2) returning *', [caseId, l]);
      await c.query("update public.inspection_cases set status = 'in_inspection' where id = $1 and status = 'open'", [caseId]);
      await this.event(c, caseId, 'session.started', { session_id: rows[0].id, lang: l });
      return mapSession(rows[0]);
    });
  }

  async seedChecklist(sessionId: string): Promise<CaseChecklistItem[]> {
    const sr = await this.pool.query(
      'select s.case_id, c.profile from public.inspection_sessions s join public.inspection_cases c on c.id = s.case_id where s.id = $1',
      [sessionId],
    );
    if (!sr.rowCount) throw new NotFoundError('session not found');
    const caseId = String(sr.rows[0].case_id);
    const drafts = generateAdaptiveChecklist(sr.rows[0].profile as PropertyProfile);
    // Bulk insert in one statement (one round trip) inside one transaction with its history event.
    const payload = drafts.map((d) => ({ code: d.code, element: d.element, title: d.title, guidance: d.guidance, basis: d.basis }));
    return this.tx(async (c) => {
      const { rows } = await c.query(
        `insert into public.case_checklist_items
           (case_id, session_id, code, section, title, guidance, element, title_i18n, guidance_i18n, basis, source_rule)
         select $1::uuid, $2::uuid, d.code, d.element, d.title->>'ru', d.guidance->>'ru', d.element, d.title, d.guidance, d.basis, $4
           from jsonb_to_recordset($3::jsonb) as d(code text, element text, title jsonb, guidance jsonb, basis text)
         on conflict (session_id, code) do nothing
         returning *`,
        [caseId, sessionId, JSON.stringify(payload), RULES_VERSION],
      );
      await this.event(c, caseId, 'checklist.seeded', { session_id: sessionId, added: rows.length, rules: RULES_VERSION });
      return rows.map(mapItem);
    });
  }

  async addChecklistItem(sessionId: string, item: NewChecklistItem): Promise<CaseChecklistItem> {
    for (const [k, v] of [['code', item.code], ['section', item.section], ['title', item.title]] as const) {
      if (typeof v !== 'string' || !v || v.length > 300) throw new ValidationError(`${k} is required (max 300 chars)`);
    }
    const sr = await this.pool.query('select case_id from public.inspection_sessions where id = $1', [sessionId]);
    if (!sr.rowCount) throw new NotFoundError('session not found');
    const caseId = String(sr.rows[0].case_id);
    return this.tx(async (c) => {
      let rows;
      try {
        ({ rows } = await c.query(
          `insert into public.case_checklist_items(case_id, session_id, code, section, title, guidance, source_rule)
           values ($1,$2,$3,$4,$5,$6,$7) returning *`,
          [caseId, sessionId, item.code, item.section, item.title, item.guidance ?? '', item.sourceRule ?? 'manual'],
        ));
      } catch (e: any) {
        if (e?.code === '23505') throw new ConflictError('checklist item code already exists in this session');
        throw e;
      }
      await this.event(c, caseId, 'checklist.item_added', { item_id: rows[0].id, code: item.code });
      return mapItem(rows[0]);
    });
  }

  async updateChecklistItem(itemId: string, patch: { status?: ChecklistStatus; comment?: string }): Promise<CaseChecklistItem> {
    const status = patch.status === undefined ? undefined : parseChecklistStatus(patch.status);
    if (patch.comment !== undefined && (typeof patch.comment !== 'string' || patch.comment.length > 3000)) {
      throw new ValidationError('comment must be a string up to 3000 chars');
    }
    if (status === undefined && patch.comment === undefined) throw new ValidationError('nothing to update');
    // One statement = one network round trip: lock, update and history event commit atomically.
    const { rows } = await this.pool.query(
      `with old as (select * from public.case_checklist_items where id = $1 for update),
            upd as (
              update public.case_checklist_items i
                 set status = coalesce($2, case when $4 and i.status = 'not_checked' and i.section <> 'free' then 'attention' else i.status end),
                     comment = coalesce($3, i.comment)
                from old where i.id = old.id
              returning i.*, old.status as old_status, old.comment as old_comment),
            ev as (
              insert into public.case_events(case_id, event_type, payload)
              select case_id, 'checklist.item_updated',
                     jsonb_build_object('item_id', id, 'code', code, 'from_status', old_status, 'to_status', status,
                                        'comment_changed', comment is distinct from old_comment)
                from upd)
       select * from upd`,
      // K-029: a written note on an item still «not checked» makes it a remark; an explicit status is never overridden
      [itemId, status ?? null, patch.comment ?? null, status === undefined && typeof patch.comment === 'string' && patch.comment.trim() !== ''],
    );
    if (!rows[0]) throw new NotFoundError('checklist item not found');
    return mapItem(rows[0]);
  }

  /** K-017: a later analysis of the same case. History is kept: getOverview returns the newest. */
  async appendOverview(caseId: string, overview: FreeOverview): Promise<void> {
    await this.pool.query("insert into public.case_events(case_id, event_type, payload) values ($1,'intake.analyzed',$2::jsonb)", [caseId, JSON.stringify({ overview })]);
  }

  /** K-018: a generated artifact of the case (e.g. the AI report draft) as a history event. */
  async appendEvent(caseId: string, type: 'report.ai_draft' | 'materials.confirmed' | 'analysis.talk' | 'analysis.clarified' | 'specialist.finding' | 'specialist.requested' | 'specialist.failed' | 'specialist.data' | 'handoff.issued' | 'handoff.used' | 'free.review' | 'translation.cached', payload: Record<string, unknown>): Promise<void> {
    await this.pool.query('insert into public.case_events(case_id, event_type, payload) values ($1,$2,$3::jsonb)', [caseId, type, JSON.stringify(payload)]);
  }

  protected async event(c: PoolClient, caseId: string, type: string, payload: Record<string, unknown>): Promise<void> {
    await c.query('insert into public.case_events(case_id, event_type, payload) values ($1,$2,$3::jsonb)', [caseId, type, JSON.stringify(payload)]);
  }

  private async tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
    const c = await this.pool.connect();
    try {
      await c.query('begin');
      const out = await fn(c);
      await c.query('commit');
      return out;
    } catch (e) {
      await c.query('rollback').catch(() => undefined);
      throw e;
    } finally {
      c.release();
    }
  }
}
