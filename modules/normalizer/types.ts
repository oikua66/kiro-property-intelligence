export interface SearchCandidateEnvelope {
  schema_version: '0.1';
  candidate_id: string;
  source: {
    source_type: string;
    source_name: string;
    source_url?: string | null;
    external_listing_id?: string | null;
  };
  retrieved_at: string;
  raw: Record<string, unknown>;
  search_score?: number | null;
  duplicate_hints?: Record<string, unknown>[];
  attachments?: Record<string, unknown>[];
}

export interface NormalizationConflict {
  field_path: string;
  claims: unknown[];
}

export interface SourceClaim {
  field_path: string;
  value: unknown;
  source_name: string;
  source_url?: string | null;
  retrieved_at: string;
}

export interface IntakeNormalizationResult {
  schema_version: '0.1';
  candidate_id: string;
  property_patch: Record<string, unknown>;
  source_claims: SourceClaim[];
  missing_fields: string[];
  conflicts: NormalizationConflict[];
  warnings?: string[];
  confidence?: number | null;
}
