import type { IncomingMessage, ServerResponse } from 'node:http';
import { DimRiaSearchAdapter } from '../modules/search/dim-ria';
import { normalizeCandidate, persistNormalizationResult } from '../modules/normalizer';
import { createPropertyMemoryClient } from '../modules/storage/supabase';
import { renderPropertyHtml } from '../modules/renderer';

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
  const city = url.searchParams.get('city') ?? 'Київ';
  const apiKey = process.env.DIM_RIA_API_KEY?.trim();
  const supabaseUrl = process.env.SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (!apiKey) {
    sendJson(res, 503, { error: 'DIM_RIA_API_KEY is not configured' });
    return;
  }
  if (!supabaseUrl) {
    sendJson(res, 503, { error: 'SUPABASE_URL is not configured' });
    return;
  }
  if (!serviceKey) {
    sendJson(res, 503, { error: 'SUPABASE_SERVICE_ROLE_KEY is not configured' });
    return;
  }

  try {
    const searchRunId = `api-p0-${Date.now()}`;
    const adapter = new DimRiaSearchAdapter({ apiKey, maxDetails: 1 });
    const candidates = await adapter.search({
      searchRunId,
      country: 'Ukraine',
      city,
      offerType: 'Sale',
      listingType: 'Residential',
      limit: 1,
      language: 'uk',
    });

    const selected = candidates[0];
    if (!selected) {
      sendJson(res, 404, { error: 'No DIM.RIA candidate returned', city });
      return;
    }

    const normalized = normalizeCandidate(selected);
    const repository = createPropertyMemoryClient(supabaseUrl, serviceKey);
    const propertyRecordId = `live:${searchRunId}:${selected.candidate_id}`;
    const propertyId = await persistNormalizationResult(repository, selected, normalized, {
      propertyRecordId,
    });

    const record = await repository.get(propertyId);
    if (!record) {
      sendJson(res, 500, { error: 'Property persisted but could not be read back', propertyId });
      return;
    }

    const page = renderPropertyHtml(record, { includeRawJson: false, locale: 'uk' });
    res.statusCode = 200;
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.setHeader('x-property-id', propertyId);
    res.setHeader('x-source', 'DIM.RIA');
    res.end(page.html);
  } catch (error) {
    const details = error instanceof Error
      ? { name: error.name, message: error.message, stack: error.stack }
      : { message: String(error) };
    sendJson(res, 502, { error: 'P0 runtime failed', details });
  }
}
