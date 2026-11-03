import type {
  IntakeNormalizationResult,
  SearchCandidateEnvelope,
  SourceClaim,
} from './types';

const CANONICAL_FIELDS = [
  'location',
  'property',
  'price',
  'description',
  'features',
  'systems',
  'media',
  'contacts',
] as const;

function claim(
  candidate: SearchCandidateEnvelope,
  fieldPath: string,
  value: unknown,
): SourceClaim {
  return {
    field_path: fieldPath,
    value,
    source_name: candidate.source.source_name,
    source_url: candidate.source.source_url ?? null,
    retrieved_at: candidate.retrieved_at,
  };
}

export function normalizeCandidate(
  candidate: SearchCandidateEnvelope,
): IntakeNormalizationResult {
  if (candidate.schema_version !== '0.1') {
    throw new Error(`Unsupported SearchCandidateEnvelope version: ${candidate.schema_version}`);
  }
  if (!candidate.candidate_id) throw new Error('candidate_id is required');
  if (!candidate.source?.source_type || !candidate.source?.source_name) {
    throw new Error('source_type and source_name are required');
  }

  const raw = candidate.raw ?? {};
  const propertyPatch: Record<string, unknown> = {};
  const sourceClaims: SourceClaim[] = [];
  const missingFields: string[] = [];
  const warnings: string[] = [];

  for (const field of CANONICAL_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(raw, field) && raw[field] != null) {
      propertyPatch[field] = raw[field];
      sourceClaims.push(claim(candidate, field, raw[field]));
    } else {
      missingFields.push(field);
    }
  }

  const passthroughSource = {
    source_type: candidate.source.source_type,
    source_name: candidate.source.source_name,
    source_url: candidate.source.source_url ?? null,
    external_listing_id: candidate.source.external_listing_id ?? null,
    retrieved_at: candidate.retrieved_at,
    candidate_id: candidate.candidate_id,
  };

  propertyPatch.sources = [passthroughSource];

  const knownKeys = new Set<string>(CANONICAL_FIELDS);
  for (const key of Object.keys(raw)) {
    if (!knownKeys.has(key)) {
      warnings.push(`Unmapped raw field retained only in source payload: ${key}`);
    }
  }

  const mappedCount = CANONICAL_FIELDS.length - missingFields.length;
  const completeness = mappedCount / CANONICAL_FIELDS.length;
  const searchConfidence =
    typeof candidate.search_score === 'number'
      ? Math.max(0, Math.min(1, candidate.search_score))
      : null;

  return {
    schema_version: '0.1',
    candidate_id: candidate.candidate_id,
    property_patch: propertyPatch,
    source_claims: sourceClaims,
    missing_fields: missingFields,
    conflicts: [],
    warnings,
    confidence: searchConfidence ?? completeness,
  };
}
