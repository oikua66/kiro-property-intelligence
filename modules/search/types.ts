import type { SearchCandidateEnvelope } from '../normalizer/types';

export interface PropertySearchQuery {
  searchRunId: string;
  country?: string;
  city?: string;
  offerType?: 'Sale' | 'Rental';
  listingType?: 'Residential' | 'Commercial';
  minPrice?: number;
  maxPrice?: number;
  minAreaM2?: number;
  maxAreaM2?: number;
  minRooms?: number;
  minBedrooms?: number;
  limit?: number;
  language?: string;
}

export interface PropertySearchAdapter {
  readonly id: string;
  readonly displayName: string;
  search(query: PropertySearchQuery): Promise<SearchCandidateEnvelope[]>;
}

export interface McpToolCaller {
  callTool(name: string, args: Record<string, unknown>): Promise<unknown>;
}
