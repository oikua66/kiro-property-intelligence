import type { SearchCandidateEnvelope } from '../normalizer/types';
import type { McpToolCaller, PropertySearchAdapter, PropertySearchQuery } from './types';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function extractJson(value: unknown): unknown {
  const root = asRecord(value);
  if (root.structuredContent != null) return root.structuredContent;
  const content = Array.isArray(root.content) ? root.content : [];
  for (const item of content) {
    const record = asRecord(item);
    if (record.type === 'text' && typeof record.text === 'string') {
      try { return JSON.parse(record.text); } catch { /* keep looking */ }
    }
  }
  return value;
}

function extractListings(payload: unknown): Record<string, unknown>[] {
  const decoded = extractJson(payload);
  if (Array.isArray(decoded)) return decoded.map(asRecord);
  const root = asRecord(decoded);
  for (const key of ['listings', 'items', 'results', 'data']) {
    if (Array.isArray(root[key])) return (root[key] as unknown[]).map(asRecord);
  }
  return [];
}

function stringValue(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number') return String(value);
  }
  return null;
}

function numberValue(record: Record<string, unknown>, ...keys: string[]): number | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'string') {
      const parsed = Number(value.replace(/[^0-9.-]/g, ''));
      if (Number.isFinite(parsed)) return parsed;
    }
  }
  return null;
}

function mapListing(
  listing: Record<string, unknown>,
  query: PropertySearchQuery,
  retrievedAt: string,
): SearchCandidateEnvelope {
  const id = stringValue(listing, 'id', 'listingId', 'listing_id') ?? crypto.randomUUID();
  const country = stringValue(listing, 'country', 'countryName');
  const city = stringValue(listing, 'city', 'locality');
  const price = numberValue(listing, 'price', 'listingPrice', 'priceEur', 'priceEUR');
  const currency = stringValue(listing, 'currency', 'listingCurrency') ?? 'EUR';
  const area = numberValue(listing, 'size', 'propertySize', 'area', 'areaM2');
  const rooms = numberValue(listing, 'rooms', 'noOfRooms', 'roomCount');
  const bedrooms = numberValue(listing, 'bedrooms', 'noOfBedrooms');
  const bathrooms = numberValue(listing, 'bathrooms', 'noOfBathrooms');
  const title = stringValue(listing, 'title', 'name');
  const description = stringValue(listing, 'description', 'summary');
  const listingType = stringValue(listing, 'listingType', 'listing_type');
  const offerType = stringValue(listing, 'offerType', 'offer_type');
  const sourceUrl = stringValue(listing, 'url', 'listingUrl', 'listing_url') ?? 'https://remax.eu/';
  const mediaSource = listing.images ?? listing.listingImages ?? listing.photos ?? [];
  const media = Array.isArray(mediaSource)
    ? mediaSource.map((item) => typeof item === 'string' ? { url: item } : asRecord(item))
    : [];
  const contactsSource = listing.contacts ?? listing.agent ?? listing.agents ?? [];
  const contacts = Array.isArray(contactsSource)
    ? contactsSource.map((item) => typeof item === 'string' ? { value: item } : asRecord(item))
    : Object.keys(asRecord(contactsSource)).length ? [asRecord(contactsSource)] : [];

  return {
    schema_version: '0.1',
    candidate_id: `remax-europe:${id}`,
    search_run_id: query.searchRunId,
    source_id: 'remax-europe',
    source_type: 'public_mcp_connector',
    source_name: 'REMAX Europe Listings',
    source_url: sourceUrl,
    external_listing_id: id,
    retrieved_at: retrievedAt,
    source_language: query.language ?? null,
    country_hint: country ?? query.country ?? null,
    raw_payload: {
      location: country || city ? { country, city } : null,
      property: {
        type: listingType,
        offer_type: offerType,
        area_m2: area,
        rooms,
        bedrooms,
        bathrooms,
      },
      price: price == null ? null : { amount: price, currency },
      description: title || description ? { title, original: description } : null,
      features: [],
      systems: null,
      media,
      contacts,
      source_raw: listing,
    },
    media_refs: media,
    contact_hints: contacts,
    search_match: {
      country: query.country ?? null,
      city: query.city ?? null,
      offer_type: query.offerType ?? null,
      listing_type: query.listingType ?? null,
    },
    search_score: null,
    duplicate_group_id: null,
    duplicate_confidence: null,
    adapter_metadata: {
      connector: 'MCP',
      endpoint: REMAX_EUROPE_MCP_ENDPOINT,
      tool: 'search_listings',
      public_read: true,
    },
    warnings: [],
  };
}

export class RemaxEuropeSearchAdapter implements PropertySearchAdapter {
  readonly id = 'remax-europe';
  readonly displayName = 'REMAX Europe Listings';

  constructor(private readonly mcp: McpToolCaller) {}

  async search(query: PropertySearchQuery): Promise<SearchCandidateEnvelope[]> {
    const args: Record<string, unknown> = {};
    if (query.country) args.country = query.country;
    if (query.city) args.city = query.city;
    if (query.offerType) args.offerType = query.offerType;
    if (query.listingType) args.listingType = query.listingType;
    if (query.minPrice != null) args.priceMin = query.minPrice;
    if (query.maxPrice != null) args.priceMax = query.maxPrice;
    if (query.minAreaM2 != null) args.sizeMin = query.minAreaM2;
    if (query.maxAreaM2 != null) args.sizeMax = query.maxAreaM2;
    if (query.minRooms != null) args.roomsMin = query.minRooms;
    if (query.language) args.language = query.language;
    if (query.limit != null) args.limit = Math.min(Math.max(query.limit, 1), 100);

    const payload = await this.mcp.callTool('search_listings', args);
    const retrievedAt = new Date().toISOString();
    return extractListings(payload).map((listing) => mapListing(listing, query, retrievedAt));
  }
}

export const REMAX_EUROPE_MCP_ENDPOINT = 'https://listings.remax.eu/mcp';
