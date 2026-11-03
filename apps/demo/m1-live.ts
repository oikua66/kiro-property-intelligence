import {
  PlusHouseSearchAdapter,
  RemaxEuropeSearchAdapter,
  REMAX_EUROPE_MCP_ENDPOINT,
  StreamableHttpMcpClient,
  searchInParallel,
} from '../../modules/search';

async function main(): Promise<void> {
  const country = process.env.SEARCH_COUNTRY ?? 'Croatia';
  const city = process.env.SEARCH_CITY ?? 'Split';
  const limit = Number(process.env.SEARCH_LIMIT ?? '5');

  const remaxMcp = new StreamableHttpMcpClient({
    endpoint: REMAX_EUROPE_MCP_ENDPOINT,
  });

  const adapters = [
    new PlusHouseSearchAdapter(),
    new RemaxEuropeSearchAdapter(remaxMcp),
  ];

  const result = await searchInParallel(adapters, {
    searchRunId: `live-${Date.now()}`,
    country,
    city,
    offerType: 'Sale',
    listingType: 'Residential',
    limit,
    language: 'en',
  });

  console.log(JSON.stringify({
    query: { country, city, limit },
    candidateCount: result.candidates.length,
    failures: result.failures,
    candidates: result.candidates.map((candidate) => ({
      candidate_id: candidate.candidate_id,
      source: candidate.source.source_name,
      source_url: candidate.source.source_url,
      location: candidate.raw.location ?? null,
      price: candidate.raw.price ?? null,
      property: candidate.raw.property ?? null,
    })),
  }, null, 2));
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
