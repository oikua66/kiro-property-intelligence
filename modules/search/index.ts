export { PlusHouseSearchAdapter } from './plushouse';
export { RemaxEuropeSearchAdapter, REMAX_EUROPE_MCP_ENDPOINT } from './remax-europe';
export { StreamableHttpMcpClient } from './mcp-http';
export type {
  McpToolCaller,
  PropertySearchAdapter,
  PropertySearchQuery,
} from './types';
export type { StreamableHttpMcpClientOptions } from './mcp-http';

import type { SearchCandidateEnvelope } from '../normalizer/types';
import type { PropertySearchAdapter, PropertySearchQuery } from './types';

export async function searchInParallel(
  adapters: PropertySearchAdapter[],
  query: PropertySearchQuery,
): Promise<{ candidates: SearchCandidateEnvelope[]; failures: { adapter: string; error: string }[] }> {
  const settled = await Promise.allSettled(adapters.map(async (adapter) => ({
    adapter: adapter.id,
    candidates: await adapter.search(query),
  })));

  const candidates: SearchCandidateEnvelope[] = [];
  const failures: { adapter: string; error: string }[] = [];

  for (let i = 0; i < settled.length; i += 1) {
    const result = settled[i];
    const adapter = adapters[i];
    if (result.status === 'fulfilled') {
      candidates.push(...result.value.candidates);
    } else {
      failures.push({
        adapter: adapter.id,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    }
  }

  return { candidates, failures };
}
