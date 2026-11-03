import type { SearchCandidateEnvelope } from '../normalizer/types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function candidateSelectionScore(candidate: SearchCandidateEnvelope): number {
  const raw = candidate.raw_payload ?? {};
  let score = 0;

  if (Object.keys(asRecord(raw.location)).length) score += 3;
  if (Object.keys(asRecord(raw.property)).length) score += 3;
  if (Object.keys(asRecord(raw.price)).length) score += 3;
  if (Object.keys(asRecord(raw.description)).length) score += 2;
  if (candidate.media_refs.length) score += 1;
  if (candidate.contact_hints.length) score += 1;
  if (candidate.source_url) score += 1;
  if (typeof candidate.search_score === 'number') score += Math.max(0, Math.min(1, candidate.search_score)) * 5;

  return score;
}

export function selectBestCandidate(
  candidates: SearchCandidateEnvelope[],
): SearchCandidateEnvelope | null {
  if (!candidates.length) return null;

  return [...candidates].sort((a, b) => {
    const scoreDelta = candidateSelectionScore(b) - candidateSelectionScore(a);
    if (scoreDelta !== 0) return scoreDelta;
    return a.candidate_id.localeCompare(b.candidate_id);
  })[0];
}
