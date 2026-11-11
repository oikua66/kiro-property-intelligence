import { randomUUID } from 'node:crypto';
import type { Pool, PoolClient } from 'pg';
import { generateInspectionChecklist } from '../inspection';
import type { PropertyMemoryRepository } from '../storage/repository';
import { buildPropertyRecord, parseChecklistStatus, parseLang, parseProfile, patchPropertyRecord } from './profile';
import {
  ConflictError,
  NotFoundError,
  ValidationError,
  type CaseAggregate,
  type CaseChecklistItem,
  type CaseEvent,
  type CaseRepository,
  type ChecklistStatus,
  type InspectionCase,
  type InspectionSession,
  type Lang,
  type NewChecklistItem,
  type PropertyProfile,
} from './types';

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
  section: String(r.section), title: String(r.title), guidance: String(r.guidance), sourceRule: String(r.source_rule),
  status: r.status, comment: String(r.comment), updatedAt: iso(r.updated_at),
});
const mapEvent = (r: any): CaseEvent => ({
  id: String(r.id), caseId: String(r.case_id), eventType: String(r.event_type),
  payload: (r.payload ?? {}) as Record<string, unknown>, createdAt: iso(r.created_at),
});

/** Inspection Case repository over Neon. Property data goes only through PropertyMemoryRepository (M3). */
export class NeonCaseRepository implements CaseRepository {
  constructor(private readonly pool: Pool, private readonly properties: PropertyMemoryRepository) {}

  async createCase(input: { profile: PropertyProfile; lang?: Lang }): Promise<CaseAggregate> {
    const profile = parseProfile(input.profile);
    const lang = parseLang(input.lang);
    const caseId = randomUUID();
    const propertyId = await this.properties.create({
      schemaVersion: '0.1',
      record: buildPropertyRecord(caseId, profile),
      sources: [{ sourceType: 'manual_intake', sourceName: 'Inspection Case profile', externalId: `case-${caseId}` }],
      reason: 'inspection_case_created',
    });
    await this.tx(async (c) => {
      await c.query(
        'insert into public.inspection_cases(id, property_id, lang, profile) values ($1,$2,$3,$4::jsonb)',
        [caseId, propertyId, lang, JSON.stringify(profile)],
      );
      await this.event(c, caseId, 'case.created', { property_id: propertyId, lang });
    });
    return (await this.getCase(caseId))!;
  }

  async getCase(caseId: string): Promise<CaseAggregate | null> {
    const cr = await this.pool.query('select * from public.inspection_cases where id = $1', [caseId]);
    if (!cr.rowCount) return null;
    const c = mapCase(cr.rows[0]);
    const [s, i, e, rec] = await Promise.all([
      this.pool.query('select * from public.inspection_sessions where case_id = $1 order by started_at, id', [caseId]),
      this.pool.query('select * from public.case_checklist_items where case_id = $1 order by created_at, code', [caseId]),
      this.pool.query('select * from public.case_events where case_id = $1 order by created_at, id', [caseId]),
      this.properties.get(c.propertyId),
    ]);
    return { case: c, propertyRecord: rec, sessions: s.rows.map(mapSession), checklist: i.rows.map(mapItem), events: e.rows.map(mapEvent) };
  }

  async updateProfile(caseId: string, patch: Partial<PropertyProfile>, expectedVersion?: number): Promise<CaseAggregate> {
    const agg = await this.getCase(caseId);
    if (!agg) throw new NotFoundError('case not found');
    parseProfile(patch, true);
    const merged = parseProfile({ ...agg.case.profile, ...patch });
    const version = expectedVersion ?? agg.case.version;
    await this.tx(async (c) => {
      const u = await c.query(
        'update public.inspection_cases set profile = $2::jsonb, version = version + 1 where id = $1 and version = $3',
        [caseId, JSON.stringify(merged), version],
      );
      if (!u.rowCount) throw new ConflictError('case was changed by someone else (version mismatch)');
      await this.event(c, caseId, 'case.profile_updated', { fields: Object.keys(patch), from_version: version });
    });
    // M3 keeps the old record as a snapshot; old claims are never overwritten silently.
    const record = patchPropertyRecord(agg.propertyRecord ?? buildPropertyRecord(caseId, merged), merged);
    await this.properties.update({ propertyId: agg.case.propertyId, schemaVersion: '0.1', record, reason: 'inspection_case_profile_updated' });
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
      'select s.case_id, c.property_id from public.inspection_sessions s join public.inspection_cases c on c.id = s.case_id where s.id = $1',
      [sessionId],
    );
    if (!sr.rowCount) throw new NotFoundError('session not found');
    const record = await this.properties.get(String(sr.rows[0].property_id));
    if (!record) throw new NotFoundError('property record not found');
    const checklist = generateInspectionChecklist(record);
    const caseId = String(sr.rows[0].case_id);
    return this.tx(async (c) => {
      const out: CaseChecklistItem[] = [];
      for (const it of checklist.items) {
        const { rows } = await c.query(
          `insert into public.case_checklist_items(case_id, session_id, code, section, title, guidance, source_rule)
           values ($1,$2,$3,$4,$5,$6,'m5-template-v0.1')
           on conflict (session_id, code) do nothing returning *`,
          [caseId, sessionId, it.id, it.section, it.title, it.guidance],
        );
        if (rows[0]) out.push(mapItem(rows[0]));
      }
      await this.event(c, caseId, 'checklist.seeded', { session_id: sessionId, added: out.length });
      return out;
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
    return this.tx(async (c) => {
      const cur = await c.query('select * from public.case_checklist_items where id = $1 for update', [itemId]);
      if (!cur.rowCount) throw new NotFoundError('checklist item not found');
      const old = cur.rows[0];
      const { rows } = await c.query(
        'update public.case_checklist_items set status = $2, comment = $3 where id = $1 returning *',
        [itemId, status ?? old.status, patch.comment ?? old.comment],
      );
      await this.event(c, String(old.case_id), 'checklist.item_updated', {
        item_id: itemId, code: old.code, from_status: old.status, to_status: rows[0].status,
        comment_changed: patch.comment !== undefined && patch.comment !== old.comment,
      });
      return mapItem(rows[0]);
    });
  }

  private async event(c: PoolClient, caseId: string, type: string, payload: Record<string, unknown>): Promise<void> {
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
