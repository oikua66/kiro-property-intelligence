export interface SearchCandidateEnvelope {
  schema_version: '0.1';
  candidate_id: string;
  search_run_id: string;
  source_id: string;
  source_type: string;
  source_name: string;
  source_url?: string | null;
  external_listing_id?: string | null;
  retrieved_at: string;
  source_language?: string | null;
  country_hint?: string | null;
  raw_payload: Record<string, unknown>;
  media_refs: Record<string, unknown>[];
  contact_hints: Record<string, unknown>[];
  search_match?: Record<string, unknown> | null;
  search_score?: number | null;
  duplicate_group_id?: string | null;
  duplicate_confidence?: number | null;
  adapter_metadata: Record<string, unknown>;
  warnings: string[];
}

export interface NormalizationConflict {
  field_path: string;
  claims: unknown[];
}

export interface SourceClaim {
  field_path: string;
  value: unknown;
  source_id: string;
  source_name: string;
  source_url?: string | null;
  retrieved_at: string;
}

export interface IntakeNormalizationResult {
  schema_version: '0.1';
  intake_id: string;
  candidate_ids: string[];
  property_match: Record<string, unknown>;
  matched_property_id?: string | null;
  property_record_patch: Record<string, unknown>;
  source_claims: SourceClaim[];
  provenance_links: Record<string, unknown>[];
  missing_fields: string[];
  conflicts: NormalizationConflict[];
  observations: Record<string, unknown>[];
  normalization_warnings: string[];
  confidence_summary: Record<string, unknown>;
  media_patch: Record<string, unknown>[];
  contacts_patch: Record<string, unknown>[];
  suggested_followups: Record<string, unknown>[];
}
