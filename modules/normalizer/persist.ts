import type { PropertyMemoryRepository } from '../storage/repository';
import type {
  PropertyConflictInput,
  PropertyRecord,
  PropertySourceInput,
} from '../storage/types';
import type {
  IntakeNormalizationResult,
  SearchCandidateEnvelope,
} from './types';

export interface PersistNormalizationOptions {
  propertyRecordId?: string;
  now?: string;
}

function toStorageSource(candidate: SearchCandidateEnvelope): PropertySourceInput {
  return {
    sourceType: candidate.source_type,
    sourceName: candidate.source_name,
    sourceUrl: candidate.source_url ?? null,
    externalId: candidate.external_listing_id ?? null,
    rawPayload: candidate.raw_payload,
    retrievedAt: candidate.retrieved_at,
  };
}

function toStorageConflicts(result: IntakeNormalizationResult): PropertyConflictInput[] {
  return result.conflicts.map((conflict) => ({
    fieldPath: conflict.field_path,
    claims: conflict.claims,
  }));
}

function confidence(result: IntakeNormalizationResult): number | null {
  const value = result.confidence_summary.overall;
  return typeof value === 'number' ? value : null;
}

function completeness(result: IntakeNormalizationResult): number {
  const value = result.confidence_summary.completeness;
  if (typeof value === 'number') return value;
  return Math.max(0, 1 - result.missing_fields.length / 8);
}

export function buildPropertyRecord(
  candidate: SearchCandidateEnvelope,
  result: IntakeNormalizationResult,
  options: PersistNormalizationOptions = {},
): PropertyRecord {
  if (result.schema_version !== '0.1') {
    throw new Error(`Unsupported IntakeNormalizationResult version: ${result.schema_version}`);
  }
  if (!result.candidate_ids.includes(candidate.candidate_id)) {
    throw new Error('Normalization result does not reference candidate');
  }

  const now = options.now ?? new Date().toISOString();
  const patch = result.property_record_patch;

  return {
    schema_version: '0.1',
    property_id: options.propertyRecordId ?? result.matched_property_id ?? `candidate:${candidate.candidate_id}`,
    status: result.matched_property_id ? 'known' : 'candidate',
    created_at: now,
    updated_at: now,
    sources: Array.isArray(patch.sources) ? patch.sources : [],
    location: patch.location ?? null,
    property: patch.property ?? null,
    price: patch.price ?? null,
    description: patch.description ?? null,
    features: Array.isArray(patch.features) ? patch.features : [],
    systems: patch.systems ?? null,
    media: Array.isArray(patch.media) ? patch.media : result.media_patch,
    contacts: Array.isArray(patch.contacts) ? patch.contacts : result.contacts_patch,
    inspections: [],
    observations: result.observations,
    recommendations: [],
    estimated_works: [],
    risks: [],
    legal_reviews: [],
    linked_cases: [],
    history: [],
    data_quality: {
      completeness: completeness(result),
      confidence: confidence(result),
      conflicts: result.conflicts,
      missing_fields: result.missing_fields,
      warnings: result.normalization_warnings,
      source_claims: result.source_claims,
      provenance_links: result.provenance_links,
      suggested_followups: result.suggested_followups,
    },
  };
}

export async function persistNormalizationResult(
  repository: PropertyMemoryRepository,
  candidate: SearchCandidateEnvelope,
  result: IntakeNormalizationResult,
  options: PersistNormalizationOptions = {},
): Promise<string> {
  const record = buildPropertyRecord(candidate, result, options);

  if (result.matched_property_id) {
    await repository.update({
      propertyId: result.matched_property_id,
      schemaVersion: '0.1',
      record,
      sources: [toStorageSource(candidate)],
      conflicts: toStorageConflicts(result),
      reason: 'm2_normalized_candidate_update',
    });
    return result.matched_property_id;
  }

  return repository.create({
    schemaVersion: '0.1',
    record,
    sources: [toStorageSource(candidate)],
    conflicts: toStorageConflicts(result),
    reason: 'm2_normalized_candidate',
  });
}
