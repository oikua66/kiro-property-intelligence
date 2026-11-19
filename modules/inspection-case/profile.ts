import { ValidationError, type ChecklistStatus, type Lang, type PropertyProfile } from './types';
import type { PropertyRecord } from '../storage/types';

const LANGS: Lang[] = ['ru', 'sr', 'en', 'he'];
const STATUSES: ChecklistStatus[] = ['not_checked', 'ok', 'attention', 'not_applicable'];
const TYPES = ['house', 'apartment', 'other'] as const;

function str(v: unknown, field: string, max = 200, required = false): string | undefined {
  if (v === undefined || v === null || v === '') {
    if (required) throw new ValidationError(`${field} is required`);
    return undefined;
  }
  if (typeof v !== 'string' || v.length > max) throw new ValidationError(`${field} must be a string up to ${max} chars`);
  return v;
}

function num(v: unknown, field: string, min: number, max: number, required = false, int = false): number | undefined {
  if (v === undefined || v === null) {
    if (required) throw new ValidationError(`${field} is required`);
    return undefined;
  }
  if (typeof v !== 'number' || !Number.isFinite(v) || v < min || v > max || (int && !Number.isInteger(v))) {
    throw new ValidationError(`${field} must be a ${int ? 'integer' : 'number'} between ${min} and ${max}`);
  }
  return v;
}

function bool(v: unknown, field: string): boolean | undefined {
  if (v === undefined || v === null) return undefined;
  if (typeof v !== 'boolean') throw new ValidationError(`${field} must be true or false`);
  return v;
}

export function parseLang(v: unknown, fallback: Lang = 'ru'): Lang {
  if (v === undefined || v === null) return fallback;
  if (!LANGS.includes(v as Lang)) throw new ValidationError('lang must be ru, sr, en or he');
  return v as Lang;
}

export function parseChecklistStatus(v: unknown): ChecklistStatus {
  if (!STATUSES.includes(v as ChecklistStatus)) throw new ValidationError('invalid checklist status');
  return v as ChecklistStatus;
}

/** Validates a full profile or (partial=true) a patch. Unknown keys are rejected. */
export function parseProfile(input: unknown, partial = false): PropertyProfile {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ValidationError('profile must be an object');
  const o = input as Record<string, unknown>;
  const allowed = ['country','region','city','address','type','floors','area_m2','plot_m2','year_built_claimed','rooms','heating','roof_type','foundation_type','water_supply','sewage','electricity','notes','subtype','building_floors','unit_floor','has_elevator','has_balcony','has_basement','has_attic'];
  for (const k of Object.keys(o)) if (!allowed.includes(k)) throw new ValidationError(`unknown profile field: ${k}`);
  const req = !partial;
  const out: Record<string, unknown> = {
    country: str(o.country, 'country', 80, req),
    region: str(o.region, 'region', 80),
    city: str(o.city, 'city', 80),
    address: str(o.address, 'address', 200),
    floors: num(o.floors, 'floors', 1, 10, req, true),
    area_m2: num(o.area_m2, 'area_m2', 5, 5000, req),
    plot_m2: num(o.plot_m2, 'plot_m2', 0, 1_000_000),
    year_built_claimed: num(o.year_built_claimed, 'year_built_claimed', 1500, 2100, false, true),
    rooms: num(o.rooms, 'rooms', 1, 100, false, true),
    heating: str(o.heating, 'heating', 100),
    roof_type: str(o.roof_type, 'roof_type', 100),
    foundation_type: str(o.foundation_type, 'foundation_type', 100),
    water_supply: str(o.water_supply, 'water_supply', 100),
    sewage: str(o.sewage, 'sewage', 100),
    electricity: str(o.electricity, 'electricity', 100),
    notes: str(o.notes, 'notes', 1000),
    subtype: str(o.subtype, 'subtype', 80),
    building_floors: num(o.building_floors, 'building_floors', 1, 100, false, true),
    unit_floor: num(o.unit_floor, 'unit_floor', -3, 100, false, true),
    has_elevator: bool(o.has_elevator, 'has_elevator'),
    has_balcony: bool(o.has_balcony, 'has_balcony'),
    has_basement: bool(o.has_basement, 'has_basement'),
    has_attic: bool(o.has_attic, 'has_attic'),
  };
  if (o.type !== undefined || req) {
    if (!TYPES.includes(o.type as (typeof TYPES)[number])) throw new ValidationError('type must be house, apartment or other');
    out.type = o.type;
  }
  return Object.fromEntries(Object.entries(out).filter(([, v]) => v !== undefined)) as unknown as PropertyProfile;
}

function systemsClaims(p: PropertyProfile): Record<string, string> | null {
  const m: Record<string, string | undefined> = {
    heating: p.heating, roof: p.roof_type, foundation: p.foundation_type, water: p.water_supply, sewage: p.sewage, electricity: p.electricity,
  };
  const out = Object.fromEntries(Object.entries(m).filter(([, v]) => v).map(([k, v]) => [k, `${v} (claimed)`]));
  return Object.keys(out).length ? out : null; // unknown systems are left absent, never invented
}

/** Builds an M0 PropertyRecord v0.1 from a profile. Only declared top-level M0 keys are used. */
export function buildPropertyRecord(caseId: string, profile: PropertyProfile, now = new Date().toISOString()): PropertyRecord {
  return {
    schema_version: '0.1',
    property_id: `case-${caseId}`,
    status: 'draft',
    created_at: now,
    updated_at: now,
    sources: [{ type: 'manual_intake', name: 'Inspection Case profile', retrieved_at: now }],
    location: { country: profile.country, region: profile.region ?? null, city: profile.city ?? null, address: profile.address ?? null },
    property: {
      type: profile.type,
      floors: profile.floors,
      area_m2: profile.area_m2,
      plot_m2: profile.plot_m2 ?? null,
      year_built_claimed: profile.year_built_claimed ?? null,
      rooms: profile.rooms ?? null,
    },
    systems: systemsClaims(profile),
    features: [],
    media: [],
    inspections: [],
    observations: [],
    recommendations: [],
    estimated_works: [],
    risks: [],
    legal_reviews: [],
    linked_cases: [caseId],
    history: [],
    data_quality: { completeness: null, confidence: null, conflicts: [] },
  };
}

/** Applies a profile patch onto an existing M0 record without dropping unrelated fields. */
export function patchPropertyRecord(record: PropertyRecord, profile: PropertyProfile, now = new Date().toISOString()): PropertyRecord {
  const base = buildPropertyRecord(String((record.linked_cases as string[] | undefined)?.[0] ?? ''), profile, now);
  return {
    ...record,
    updated_at: now,
    location: base.location,
    property: base.property,
    systems: base.systems ?? record.systems ?? null,
  };
}
