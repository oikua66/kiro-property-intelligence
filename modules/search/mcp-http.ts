import type { McpToolCaller } from './types';

const MODERN_PROTOCOL_VERSION = '2026-07-28';
const LEGACY_PROTOCOL_VERSION = '2025-11-25';

interface JsonRpcSuccess {
  jsonrpc: '2.0';
  id: number | string;
  result: unknown;
}

interface JsonRpcFailure {
  jsonrpc: '2.0';
  id: number | string | null;
  error: {
    code: number;
    message: string;
    data?: unknown;
  };
}

type JsonRpcResponse = JsonRpcSuccess | JsonRpcFailure;

function isFailure(value: JsonRpcResponse): value is JsonRpcFailure {
  return 'error' in value;
}

async function parseJsonRpc(response: Response): Promise<JsonRpcResponse> {
  const contentType = response.headers.get('content-type') ?? '';

  if (contentType.includes('text/event-stream')) {
    const body = await response.text();
    const dataLine = body
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line.startsWith('data:'));
    if (!dataLine) throw new Error('MCP SSE response did not contain a data event');
    return JSON.parse(dataLine.slice(5).trim()) as JsonRpcResponse;
  }

  return await response.json() as JsonRpcResponse;
}

export interface StreamableHttpMcpClientOptions {
  endpoint: string;
  clientName?: string;
  clientVersion?: string;
  fetchImpl?: typeof fetch;
}

/**
 * Minimal MCP Streamable HTTP client for public read-only connectors.
 *
 * It prefers the modern 2026-07-28 stateless protocol. If the server rejects
 * that era, it falls back to the last handshake-era protocol (2025-11-25).
 */
export class StreamableHttpMcpClient implements McpToolCaller {
  private readonly endpoint: string;
  private readonly clientName: string;
  private readonly clientVersion: string;
  private readonly fetchImpl: typeof fetch;
  private nextId = 1;
  private legacySessionId: string | null = null;
  private legacyInitialized = false;

  constructor(options: StreamableHttpMcpClientOptions) {
    this.endpoint = options.endpoint;
    this.clientName = options.clientName ?? 'kiro-property-intelligence';
    this.clientVersion = options.clientVersion ?? '0.1.0';
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<unknown> {
    try {
      return await this.callModern(name, args);
    } catch (modernError) {
      try {
        return await this.callLegacy(name, args);
      } catch (legacyError) {
        const modernMessage = modernError instanceof Error ? modernError.message : String(modernError);
        const legacyMessage = legacyError instanceof Error ? legacyError.message : String(legacyError);
        throw new Error(`MCP tool call failed in modern and legacy modes. modern=${modernMessage}; legacy=${legacyMessage}`);
      }
    }
  }

  private async callModern(name: string, args: Record<string, unknown>): Promise<unknown> {
    const id = this.nextId++;
    const payload = {
      jsonrpc: '2.0',
      id,
      method: 'tools/call',
      params: {
        name,
        arguments: args,
        _meta: {
          'io.modelcontextprotocol/clientInfo': {
            name: this.clientName,
            version: this.clientVersion,
          },
          'io.modelcontextprotocol/clientCapabilities': {},
        },
      },
    };

    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
        'MCP-Protocol-Version': MODERN_PROTOCOL_VERSION,
        'Mcp-Method': 'tools/call',
        'Mcp-Name': name,
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const rpc = await parseJsonRpc(response);
    if (isFailure(rpc)) throw new Error(`${rpc.error.code}: ${rpc.error.message}`);
    return rpc.result;
  }

  private async ensureLegacyInitialized(): Promise<void> {
    if (this.legacyInitialized) return;

    const id = this.nextId++;
    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method: 'initialize',
        params: {
          protocolVersion: LEGACY_PROTOCOL_VERSION,
          capabilities: {},
          clientInfo: {
            name: this.clientName,
            version: this.clientVersion,
          },
        },
      }),
    });

    if (!response.ok) throw new Error(`legacy initialize HTTP ${response.status}`);

    const rpc = await parseJsonRpc(response);
    if (isFailure(rpc)) throw new Error(`${rpc.error.code}: ${rpc.error.message}`);

    this.legacySessionId = response.headers.get('mcp-session-id');
    this.legacyInitialized = true;

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'MCP-Protocol-Version': LEGACY_PROTOCOL_VERSION,
    };
    if (this.legacySessionId) headers['Mcp-Session-Id'] = this.legacySessionId;

    const initializedResponse = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        method: 'notifications/initialized',
      }),
    });

    if (!initializedResponse.ok) {
      this.legacyInitialized = false;
      throw new Error(`legacy initialized notification HTTP ${initializedResponse.status}`);
    }
  }

  private async callLegacy(name: string, args: Record<string, unknown>): Promise<unknown> {
    await this.ensureLegacyInitialized();
    const id = this.nextId++;
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json, text/event-stream',
      'MCP-Protocol-Version': LEGACY_PROTOCOL_VERSION,
    };
    if (this.legacySessionId) headers['Mcp-Session-Id'] = this.legacySessionId;

    const response = await this.fetchImpl(this.endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        jsonrpc: '2.0',
        id,
        method: 'tools/call',
        params: {
          name,
          arguments: args,
        },
      }),
    });

    if (!response.ok) throw new Error(`legacy tools/call HTTP ${response.status}`);

    const rpc = await parseJsonRpc(response);
    if (isFailure(rpc)) throw new Error(`${rpc.error.code}: ${rpc.error.message}`);
    return rpc.result;
  }
}
