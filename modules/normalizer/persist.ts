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
    sourceType: candidate.source.source_type,
    sourceName: candidate.source.source_name,
    sourceUrl: candidate.source.source_url ?? null,
    externalId: candidate.source.external_listing_id ?? null,
    rawPayload: candidate.raw,
    retrievedAt: candidate.retrieved_at,
  };
}

function toStorageConflicts(result: IntakeNormalizationResult): PropertyConflictInput[] {
  return result.conflicts.map((conflict) => ({
    fieldPath: conflict.field_path,
    claims: conflict.claims,
  }));
}

export function buildPropertyRecord(
  candidate: SearchCandidateEnvelope,
  result: IntakeNormalizationResult,
  options: PersistNormalizationOptions = {},
): PropertyRecord {
  if (result.schema_version !== '0.1') {
    throw new Error(`Unsupported IntakeNormalizationResult version: ${result.schema_version}`);
  }
  if (result.candidate_id !== candidate.candidate_id) {
    throw new Error('Normalization result candidate_id does not match candidate');
  }

  const now = options.now ?? new Date().toISOString();
  const patch = result.property_patch;

  return {
    schema_version: '0.1',
    property_id: options.propertyRecordId ?? `candidate:${candidate.candidate_id}`,
    status: 'candidate',
    created_at: now,
    updated_at: now,
    sources: Array.isArray(patch.sources) ? patch.sources : [],
    location: patch.location ?? null,
    property: patch.property ?? null,
    price: patch.price ?? null,
    description: patch.description ?? null,
    features: Array.isArray(patch.features) ? patch.features : [],
    systems: patch.systems ?? null,
    media: Array.isArray(patch.media) ? patch.media : [],
    contacts: Array.isArray(patch.contacts) ? patch.contacts : [],
    inspections: [],
    observations: [],
    recommendations: [],
    estimated_works: [],
    risks: [],
    legal_reviews: [],
    linked_cases: [],
    history: [],
    data_quality: {
      completeness: 1 - result.missing_fields.length / 8,
      confidence: result.confidence ?? null,
      conflicts: result.conflicts,
      missing_fields: result.missing_fields,
      warnings: result.warnings ?? [],
      source_claims: result.source_claims,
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

  return repository.create({
    schemaVersion: '0.1',
    record,
    sources: [toStorageSource(candidate)],
    conflicts: toStorageConflicts(result),
    reason: 'm2_normalized_candidate',
  });
}
