import type { IncomingMessage, ServerResponse } from 'node:http';
import { DimRiaSearchAdapter } from '../modules/search/dim-ria';

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed' });
    return;
  }

  const url = new URL(req.url ?? '/', 'https://local.invalid');
  const country = url.searchParams.get('country') ?? 'Ukraine';
  const city = url.searchParams.get('city') ?? 'Київ';
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? '1') || 1, 1), 3);
  const apiKey = process.env.DIM_RIA_API_KEY?.trim();

  if (!apiKey) {
    sendJson(res, 503, { error: 'DIM_RIA_API_KEY is not configured' });
    return;
  }

  try {
    const adapter = new DimRiaSearchAdapter({ apiKey, maxDetails: 3 });
    const candidates = await adapter.search({
      searchRunId: `api-${Date.now()}`,
      country,
      city,
      offerType: 'Sale',
      listingType: 'Residential',
      limit,
      language: 'uk',
    });

    sendJson(res, 200, {
      source: 'DIM.RIA',
      query: { country, city, limit },
      count: candidates.length,
      candidates: candidates.map((candidate) => ({
        candidate_id: candidate.candidate_id,
        source_url: candidate.source_url ?? null,
        external_listing_id: candidate.external_listing_id ?? null,
        location: candidate.raw_payload.location ?? null,
        property: candidate.raw_payload.property ?? null,
        price: candidate.raw_payload.price ?? null,
        media_count: candidate.media_refs.length,
      })),
    });
  } catch (error) {
    sendJson(res, 502, {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
