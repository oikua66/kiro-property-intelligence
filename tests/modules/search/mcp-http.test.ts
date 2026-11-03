import assert from 'node:assert/strict';
import test from 'node:test';
import { StreamableHttpMcpClient } from '../../../modules/search/mcp-http';

function jsonRpc(
  result: unknown,
  id: number | string | null = 1,
  headers: HeadersInit = {},
): Response {
  const responseHeaders = new Headers(headers);
  responseHeaders.set('content-type', 'application/json');
  return new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), {
    status: 200,
    headers: responseHeaders,
  });
}

test('MCP HTTP client uses modern 2026-07-28 stateless tools/call', async () => {
  const seen: { headers: Headers; body: Record<string, unknown> }[] = [];
  const fetchMock: typeof fetch = async (_input, init) => {
    const headers = new Headers(init?.headers);
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    seen.push({ headers, body });
    return jsonRpc({ structuredContent: { listings: [] } }, 1);
  };

  const client = new StreamableHttpMcpClient({
    endpoint: 'https://mcp.example.test/mcp',
    fetchImpl: fetchMock,
  });

  const result = await client.callTool('search_listings', { country: 'Italy' });
  assert.deepEqual(result, { structuredContent: { listings: [] } });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].headers.get('MCP-Protocol-Version'), '2026-07-28');
  assert.equal(seen[0].headers.get('Mcp-Method'), 'tools/call');
  assert.equal(seen[0].headers.get('Mcp-Name'), 'search_listings');
  assert.equal(seen[0].body.method, 'tools/call');
});

test('MCP HTTP client falls back to legacy initialize/session flow', async () => {
  const methods: string[] = [];
  let call = 0;
  const fetchMock: typeof fetch = async (_input, init) => {
    call += 1;
    const body = JSON.parse(String(init?.body)) as { id?: number; method?: string };
    methods.push(body.method ?? '');

    if (call === 1) {
      return new Response(JSON.stringify({ error: 'modern unsupported' }), {
        status: 400,
        headers: { 'content-type': 'application/json' },
      });
    }

    if (body.method === 'initialize') {
      return jsonRpc({
        protocolVersion: '2025-11-25',
        capabilities: { tools: {} },
        serverInfo: { name: 'legacy-test', version: '1' },
      }, body.id ?? 2, { 'mcp-session-id': 'session-123' });
    }

    if (body.method === 'notifications/initialized') {
      return new Response(null, { status: 202 });
    }

    if (body.method === 'tools/call') {
      const headers = new Headers(init?.headers);
      assert.equal(headers.get('Mcp-Session-Id'), 'session-123');
      assert.equal(headers.get('MCP-Protocol-Version'), '2025-11-25');
      return jsonRpc(
        { content: [{ type: 'text', text: '{"listings":[]}' }] },
        body.id ?? 3,
      );
    }

    throw new Error(`Unexpected method ${body.method}`);
  };

  const client = new StreamableHttpMcpClient({
    endpoint: 'https://legacy.example.test/mcp',
    fetchImpl: fetchMock,
  });

  const result = await client.callTool('search_listings', { country: 'Spain' });
  assert.deepEqual(result, { content: [{ type: 'text', text: '{"listings":[]}' }] });
  assert.deepEqual(methods, [
    'tools/call',
    'initialize',
    'notifications/initialized',
    'tools/call',
  ]);
});
