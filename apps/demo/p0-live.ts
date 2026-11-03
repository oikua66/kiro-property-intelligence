import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import {
  DimRiaSearchAdapter,
  PlusHouseSearchAdapter,
  RemaxEuropeSearchAdapter,
  REMAX_EUROPE_MCP_ENDPOINT,
  StreamableHttpMcpClient,
  searchInParallel,
  selectBestCandidate,
} from '../../modules/search';
import type { PropertySearchAdapter } from '../../modules/search/types';
import { normalizeCandidate, persistNormalizationResult } from '../../modules/normalizer';
import { createPropertyMemoryClient } from '../../modules/storage/supabase';
import { renderPropertyHtml } from '../../modules/renderer';

async function main(): Promise<void> {
  const country = process.env.SEARCH_COUNTRY ?? 'Croatia';
  const city = process.env.SEARCH_CITY ?? 'Split';
  const limit = Number(process.env.SEARCH_LIMIT ?? '5');
  const searchRunId = `p0-live-${Date.now()}`;

  const remaxMcp = new StreamableHttpMcpClient({
    endpoint: REMAX_EUROPE_MCP_ENDPOINT,
  });

  const adapters: PropertySearchAdapter[] = [
    new PlusHouseSearchAdapter(),
    new RemaxEuropeSearchAdapter(remaxMcp),
  ];

  const dimRiaApiKey = process.env.DIM_RIA_API_KEY?.trim();
  if (dimRiaApiKey) {
    adapters.push(new DimRiaSearchAdapter({ apiKey: dimRiaApiKey }));
  }

  const { candidates, failures } = await searchInParallel(
    adapters,
    {
      searchRunId,
      country,
      city,
      offerType: 'Sale',
      listingType: 'Residential',
      limit,
      language: country.toLowerCase().includes('ukraine') ? 'uk' : 'en',
    },
  );

  const selected = selectBestCandidate(candidates);
  if (!selected) {
    throw new Error(`No live candidates returned. Failures: ${JSON.stringify(failures)}`);
  }

  const normalized = normalizeCandidate(selected);
  const repository = createPropertyMemoryClient();
  const propertyRecordId = `live:${searchRunId}:${selected.candidate_id}`;
  const propertyId = await persistNormalizationResult(repository, selected, normalized, {
    propertyRecordId,
  });

  const record = await repository.get(propertyId);
  if (!record) throw new Error(`Persisted property ${propertyId} could not be read back`);

  const page = renderPropertyHtml(record, { includeRawJson: true });
  const outDir = resolve(process.cwd(), 'artifacts/demo/live');
  await mkdir(outDir, { recursive: true });
  const safeName = propertyId.replace(/[^a-zA-Z0-9._-]+/g, '-');
  const outPath = resolve(outDir, `${safeName}.html`);
  await writeFile(outPath, page.html, 'utf8');

  console.log(JSON.stringify({
    query: { country, city, limit },
    enabledAdapters: adapters.map((adapter) => adapter.id),
    searchRunId,
    candidateCount: candidates.length,
    failures,
    selected: {
      candidateId: selected.candidate_id,
      source: selected.source_name,
      sourceUrl: selected.source_url ?? null,
      externalListingId: selected.external_listing_id ?? null,
    },
    normalization: {
      intakeId: normalized.intake_id,
      missingFields: normalized.missing_fields,
      warnings: normalized.normalization_warnings,
      confidence: normalized.confidence_summary,
    },
    persisted: {
      propertyId,
      sourceCount: page.sourceCount,
      conflictCount: page.conflictCount,
    },
    output: outPath,
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
