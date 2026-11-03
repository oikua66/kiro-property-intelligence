import type { SearchCandidateEnvelope } from '../normalizer/types';
import type { PropertySearchAdapter, PropertySearchQuery } from './types';

const API_BASE = 'https://developers.ria.com/dom';
const DOM_BASE = 'https://dom.ria.com/uk';
const CDN_BASE = 'https://cdn.riastatic.com/photos';

interface DimRiaAdapterOptions {
  apiKey: string;
  fetchImpl?: typeof fetch;
  maxDetails?: number;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function stringValue(record: Record<string, unknown>, ...keys: string[]): string | null {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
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

function normalizeToken(value: string): string {
  return value
    .trim()
    .toLocaleLowerCase('uk-UA')
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ');
}

function isUkraine(country?: string): boolean {
  if (!country) return true;
  return new Set(['ua', 'ukr', 'ukraine', 'україна', 'украина']).has(normalizeToken(country));
}

function photoUrl(file: string): string {
  const xlFile = file.replace(/\.jpe?g$/i, (ext) => `xl${ext}`);
  return `${CDN_BASE}/${xlFile.replace(/^\/+/, '')}`;
}

function extractPhotos(detail: Record<string, unknown>): Record<string, unknown>[] {
  const photos = asRecord(detail.photos);
  return Object.values(photos)
    .map(asRecord)
    .map((photo) => stringValue(photo, 'file'))
    .filter((file): file is string => Boolean(file))
    .map((file) => ({ url: photoUrl(file) }));
}

function sourceUrl(detail: Record<string, unknown>, id: string): string {
  const beautiful = stringValue(detail, 'beautiful_url');
  if (beautiful) return `${DOM_BASE}/${beautiful.replace(/^\/+/, '')}`;
  return `https://dom.ria.com/uk/realty-${encodeURIComponent(id)}.html`;
}

function mapDetail(
  detail: Record<string, unknown>,
  query: PropertySearchQuery,
  retrievedAt: string,
): SearchCandidateEnvelope {
  const id = stringValue(detail, 'realty_id', '_id', 'id') ?? crypto.randomUUID();
  const city = stringValue(detail, 'city_name_uk', 'city_name');
  const state = stringValue(detail, 'state_name_uk', 'state_name');
  const district = stringValue(detail, 'admin_district_name_uk', 'district_name_uk', 'district_name');
  const street = stringValue(detail, 'street_name_uk', 'street_name');
  const building = stringValue(detail, 'building_number_str');
  const price = numberValue(detail, 'price_total', 'price');
  const currency = stringValue(detail, 'currency_type') ?? 'USD';
  const area = numberValue(detail, 'total_square_meters');
  const rooms = numberValue(detail, 'rooms_count');
  const floor = numberValue(detail, 'floor');
  const floors = numberValue(detail, 'floors_count');
  const propertyType = stringValue(detail, 'realty_type_name');
  const transactionType = stringValue(detail, 'advert_type_name');
  const description = stringValue(detail, 'description_uk', 'description');
  const title = stringValue(detail, 'title', 'advert_title');
  const images = extractPhotos(detail);
  const user = asRecord(detail.user);
  const contacts = Object.keys(user).length ? [user] : [];
  const url = sourceUrl(detail, id);

  return {
    schema_version: '0.1',
    candidate_id: `dim-ria:${id}`,
    search_run_id: query.searchRunId,
    source_id: 'dim-ria',
    source_type: 'official_rest_api',
    source_name: 'DIM.RIA',
    source_url: url,
    external_listing_id: id,
    retrieved_at: retrievedAt,
    source_language: 'uk',
    country_hint: 'Ukraine',
    raw_payload: {
      location: {
        country: 'Ukraine',
        state,
        city,
        district,
        street,
        building,
        latitude: numberValue(detail, 'latitude'),
        longitude: numberValue(detail, 'longitude'),
      },
      property: {
        type: propertyType,
        transaction_type: transactionType,
        area_m2: area,
        rooms,
        floor,
        floors_total: floors,
        inspected: detail.inspected ?? null,
      },
      price: price == null ? null : { amount: price, currency },
      description: title || description ? { title, original: description } : null,
      features: [],
      systems: null,
      media: images,
      contacts,
      source_raw: detail,
    },
    media_refs: images,
    contact_hints: contacts,
    search_match: {
      country: query.country ?? 'Ukraine',
      city: query.city ?? null,
      offer_type: query.offerType ?? null,
      listing_type: query.listingType ?? null,
    },
    search_score: null,
    duplicate_group_id: null,
    duplicate_confidence: null,
    adapter_metadata: {
      provider: 'RIA.com Developers API',
      search_endpoint: '/dom/search',
      detail_endpoint: '/dom/info/:id',
      public_service: false,
      auth: 'api_key query parameter',
      current_profile: 'apartments',
      backlink_required: true,
    },
    warnings: [
      'DIM.RIA v0.1 adapter currently maps Residential searches to the apartment search profile.',
    ],
  };
}

export class DimRiaSearchAdapter implements PropertySearchAdapter {
  readonly id = 'dim-ria';
  readonly displayName = 'DIM.RIA';
  private readonly fetchImpl: typeof fetch;
  private readonly maxDetails: number;

  constructor(private readonly options: DimRiaAdapterOptions) {
    if (!options.apiKey.trim()) throw new Error('DIM.RIA API key is required');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.maxDetails = Math.min(Math.max(options.maxDetails ?? 10, 1), 10);
  }

  private async getJson(path: string, params: URLSearchParams = new URLSearchParams()): Promise<unknown> {
    params.set('api_key', this.options.apiKey);
    const response = await this.fetchImpl(`${API_BASE}${path}?${params.toString()}`, {
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) throw new Error(`DIM.RIA request failed: HTTP ${response.status}`);
    return response.json();
  }

  private async resolveCity(city: string): Promise<{ stateId: number; cityId: number }> {
    const target = normalizeToken(city);
    const states = asArray(await this.getJson('/states')).map(asRecord);
    const state = states.find((item) => {
      const candidates = [
        stringValue(item, 'region_name'),
        stringValue(item, 'name'),
        stringValue(item, 'eng_name'),
        stringValue(item, 'translit'),
      ].filter((value): value is string => Boolean(value));
      return candidates.some((value) => normalizeToken(value) === target);
    });

    if (!state) {
      throw new Error(`DIM.RIA city resolution currently supports regional centers; could not resolve ${city}`);
    }

    const stateId = numberValue(state, 'stateID', 'state_id');
    if (stateId == null) throw new Error(`DIM.RIA state id missing for ${city}`);

    const cityParams = new URLSearchParams({ lang_id: '4' });
    const cities = asArray(await this.getJson(`/cities/${stateId}`, cityParams)).map(asRecord);
    const cityRecord = cities.find((item) => {
      const candidates = [stringValue(item, 'name'), stringValue(item, 'eng')]
        .filter((value): value is string => Boolean(value));
      return candidates.some((value) => normalizeToken(value) === target);
    });
    const cityId = cityRecord ? numberValue(cityRecord, 'cityID', 'city_id') : null;
    if (cityId == null) throw new Error(`DIM.RIA city id missing for ${city}`);

    return { stateId, cityId };
  }

  async search(query: PropertySearchQuery): Promise<SearchCandidateEnvelope[]> {
    if (!isUkraine(query.country)) return [];
    if (query.listingType === 'Commercial') return [];
    if (query.offerType && query.offerType !== 'Sale') {
      throw new Error('DIM.RIA v0.1 adapter currently supports Sale apartment searches only');
    }
    if (!query.city) throw new Error('DIM.RIA search requires city for the v0.1 adapter');

    const { stateId, cityId } = await this.resolveCity(query.city);
    const params = new URLSearchParams({
      category: '1',
      realty_type: '2',
      operation_type: '1',
      state_id: String(stateId),
      city_id: String(cityId),
      page: '0',
    });

    if (query.minRooms != null) params.set('characteristic[209][from]', String(query.minRooms));
    if (query.minAreaM2 != null) params.set('characteristic[214][from]', String(query.minAreaM2));
    if (query.maxAreaM2 != null) params.set('characteristic[214][to]', String(query.maxAreaM2));
    if (query.minPrice != null) params.set('characteristic[234][from]', String(query.minPrice));
    if (query.maxPrice != null) params.set('characteristic[234][to]', String(query.maxPrice));

    const searchPayload = asRecord(await this.getJson('/search', params));
    const ids = asArray(searchPayload.items)
      .map((value) => typeof value === 'number' || typeof value === 'string' ? String(value) : null)
      .filter((value): value is string => Boolean(value));
    const requestedLimit = Math.min(Math.max(query.limit ?? 5, 1), this.maxDetails);
    const selectedIds = ids.slice(0, requestedLimit);
    const retrievedAt = new Date().toISOString();

    const details = await Promise.all(
      selectedIds.map(async (id) => asRecord(await this.getJson(`/info/${encodeURIComponent(id)}`))),
    );

    return details.map((detail) => mapDetail(detail, query, retrievedAt));
  }
}

export type { DimRiaAdapterOptions };
