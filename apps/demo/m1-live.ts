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

async function main(): Promise<void> {
  const country = process.env.SEARCH_COUNTRY ?? 'Croatia';
  const city = process.env.SEARCH_CITY ?? 'Split';
  const limit = Number(process.env.SEARCH_LIMIT ?? '5');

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

  const result = await searchInParallel(adapters, {
    searchRunId: `live-${Date.now()}`,
    country,
    city,
    offerType: 'Sale',
    listingType: 'Residential',
    limit,
    language: country.toLowerCase().includes('ukraine') ? 'uk' : 'en',
  });

  const selected = selectBestCandidate(result.candidates);

  console.log(JSON.stringify({
    query: { country, city, limit },
    enabledAdapters: adapters.map((adapter) => adapter.id),
    candidateCount: result.candidates.length,
    failures: result.failures,
    selectedCandidateId: selected?.candidate_id ?? null,
    candidates: result.candidates.map((candidate) => ({
      candidate_id: candidate.candidate_id,
      source: candidate.source_name,
      source_url: candidate.source_url ?? null,
      location: candidate.raw_payload.location ?? null,
      price: candidate.raw_payload.price ?? null,
      property: candidate.raw_payload.property ?? null,
    })),
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
