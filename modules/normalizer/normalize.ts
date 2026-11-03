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
    source_id: candidate.source_id,
    source_name: candidate.source_name,
    source_url: candidate.source_url ?? null,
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
  if (!candidate.search_run_id) throw new Error('search_run_id is required');
  if (!candidate.source_id || !candidate.source_type || !candidate.source_name) {
    throw new Error('source_id, source_type and source_name are required');
  }

  const raw = candidate.raw_payload ?? {};
  const propertyPatch: Record<string, unknown> = {};
  const sourceClaims: SourceClaim[] = [];
  const missingFields: string[] = [];
  const warnings: string[] = [...candidate.warnings];

  for (const field of CANONICAL_FIELDS) {
    if (Object.prototype.hasOwnProperty.call(raw, field) && raw[field] != null) {
      propertyPatch[field] = raw[field];
      sourceClaims.push(claim(candidate, field, raw[field]));
    } else {
      missingFields.push(field);
    }
  }

  propertyPatch.sources = [{
    source_id: candidate.source_id,
    source_type: candidate.source_type,
    source_name: candidate.source_name,
    source_url: candidate.source_url ?? null,
    external_listing_id: candidate.external_listing_id ?? null,
    retrieved_at: candidate.retrieved_at,
    candidate_id: candidate.candidate_id,
  }];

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
    intake_id: `intake:${candidate.candidate_id}`,
    candidate_ids: [candidate.candidate_id],
    property_match: {
      status: 'new_candidate',
      duplicate_group_id: candidate.duplicate_group_id ?? null,
      duplicate_confidence: candidate.duplicate_confidence ?? null,
    },
    matched_property_id: null,
    property_record_patch: propertyPatch,
    source_claims: sourceClaims,
    provenance_links: sourceClaims.map((item) => ({
      field_path: item.field_path,
      source_id: item.source_id,
      source_url: item.source_url ?? null,
    })),
    missing_fields: missingFields,
    conflicts: [],
    observations: [],
    normalization_warnings: warnings,
    confidence_summary: {
      overall: searchConfidence ?? completeness,
      completeness,
      search_score: searchConfidence,
    },
    media_patch: candidate.media_refs,
    contacts_patch: candidate.contact_hints,
    suggested_followups: missingFields.map((field) => ({
      type: 'missing_field',
      field_path: field,
    })),
  };
}
