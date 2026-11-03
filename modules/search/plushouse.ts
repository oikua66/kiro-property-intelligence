import type { SearchCandidateEnvelope } from '../normalizer/types';
import type { PropertySearchAdapter, PropertySearchQuery } from './types';

const BASE_URL = 'https://plushouse.eu';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function firstString(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value;
    if (typeof value === 'number') return String(value);
  }
  return null;
}

function firstNumber(record: Record<string, unknown>, ...keys: string[]): number | null {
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

function extractListings(payload: unknown): Record<string, unknown>[] {
  if (Array.isArray(payload)) return payload.map(asRecord);
  const root = asRecord(payload);
  for (const key of ['listings', 'data', 'items', 'results']) {
    const items = asArray(root[key]);
    if (items.length) return items.map(asRecord);
  }
  return [];
}

function mapListing(
  listing: Record<string, unknown>,
  query: PropertySearchQuery,
  retrievedAt: string,
): SearchCandidateEnvelope {
  const id = firstString(listing, 'id', '_id', 'listingId', 'slug') ?? crypto.randomUUID();
  const country = firstString(listing, 'country', 'countryCode');
  const city = firstString(listing, 'city', 'municipality');
  const price = firstNumber(listing, 'price', 'askingPrice', 'amount');
  const currency = firstString(listing, 'currency', 'priceCurrency') ?? 'EUR';
  const area = firstNumber(listing, 'area', 'areaM2', 'size', 'surface');
  const rooms = firstNumber(listing, 'rooms', 'roomCount');
  const bedrooms = firstNumber(listing, 'bedrooms', 'bedroomCount');
  const bathrooms = firstNumber(listing, 'bathrooms', 'bathroomCount');
  const title = firstString(listing, 'title', 'name');
  const description = firstString(listing, 'description', 'summary');
  const transactionType = firstString(listing, 'listingType', 'offerType', 'transactionType');
  const category = firstString(listing, 'category', 'propertyType', 'type');
  const sourceUrl = firstString(listing, 'url', 'listingUrl', 'publicUrl') ?? `${BASE_URL}/api/listings/${encodeURIComponent(id)}`;
  const images = asArray(listing.images ?? listing.photos ?? listing.media)
    .map((item) => typeof item === 'string' ? { url: item } : asRecord(item));
  const contacts = asArray(listing.contacts ?? listing.agents ?? listing.agency)
    .map((item) => typeof item === 'string' ? { value: item } : asRecord(item));

  return {
    schema_version: '0.1',
    candidate_id: `plushouse:${id}`,
    search_run_id: query.searchRunId,
    source_id: 'plushouse',
    source_type: 'public_rest_api',
    source_name: 'PlusHouse',
    source_url: sourceUrl,
    external_listing_id: id,
    retrieved_at: retrievedAt,
    source_language: null,
    country_hint: country ?? query.country ?? null,
    raw_payload: {
      location: country || city ? { country, city } : null,
      property: {
        type: category,
        transaction_type: transactionType,
        area_m2: area,
        rooms,
        bedrooms,
        bathrooms,
      },
      price: price == null ? null : { amount: price, currency },
      description: title || description ? { title, original: description } : null,
      features: asArray(listing.features).map((item) => typeof item === 'string' ? { name: item } : asRecord(item)),
      systems: null,
      media: images,
      contacts,
      source_raw: listing,
    },
    media_refs: images,
    contact_hints: contacts,
    search_match: {
      country: query.country ?? null,
      city: query.city ?? null,
      offer_type: query.offerType ?? null,
    },
    search_score: null,
    duplicate_group_id: null,
    duplicate_confidence: null,
    adapter_metadata: {
      endpoint: '/api/listings',
      public_read: true,
      max_limit: 60,
    },
    warnings: [],
  };
}

export class PlusHouseSearchAdapter implements PropertySearchAdapter {
  readonly id = 'plushouse';
  readonly displayName = 'PlusHouse';

  constructor(private readonly fetchImpl: typeof fetch = fetch) {}

  async search(query: PropertySearchQuery): Promise<SearchCandidateEnvelope[]> {
    const params = new URLSearchParams();
    params.set('limit', String(Math.min(Math.max(query.limit ?? 20, 1), 60)));
    if (query.country) params.set('country', query.country);
    if (query.city) params.set('city', query.city);
    if (query.offerType) params.set('listingType', query.offerType);
    if (query.minPrice != null) params.set('minPrice', String(query.minPrice));
    if (query.maxPrice != null) params.set('maxPrice', String(query.maxPrice));
    if (query.minBedrooms != null) params.set('bedrooms', String(query.minBedrooms));

    const response = await this.fetchImpl(`${BASE_URL}/api/listings?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      throw new Error(`PlusHouse search failed: HTTP ${response.status}`);
    }

    const payload: unknown = await response.json();
    const retrievedAt = new Date().toISOString();
    return extractListings(payload).map((listing) => mapListing(listing, query, retrievedAt));
  }
}
