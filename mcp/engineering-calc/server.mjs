#!/usr/bin/env node
// MCP server (stdio, JSON-RPC 2.0) exposing the deterministic engineering calculations of calc.mjs to Kiro agents.
// No network, no files, no state: every call is a pure function of its arguments.
import { createInterface } from 'node:readline';
import { TOOLS } from './calc.mjs';

const send = (m) => process.stdout.write(JSON.stringify(m) + '\n');
const ok = (id, result) => send({ jsonrpc: '2.0', id, result });
const fail = (id, code, message) => send({ jsonrpc: '2.0', id, error: { code, message } });

createInterface({ input: process.stdin }).on('line', (line) => {
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg ?? {};
  if (method === 'initialize') return ok(id, { protocolVersion: params?.protocolVersion ?? '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'little-engineer-calc', version: '0.1.0' } });
  if (method === 'notifications/initialized' || id === undefined) return;
  if (method === 'ping') return ok(id, {});
  if (method === 'tools/list') return ok(id, { tools: Object.entries(TOOLS).map(([name, t]) => ({ name, description: t.description, inputSchema: t.schema })) });
  if (method === 'tools/call') {
    const t = TOOLS[params?.name];
    if (!t) return fail(id, -32602, `unknown tool ${params?.name}`);
    try { return ok(id, { content: [{ type: 'text', text: JSON.stringify(t.fn(params.arguments ?? {}), null, 1) }] }); }
    catch (e) { return ok(id, { isError: true, content: [{ type: 'text', text: `input error: ${e instanceof Error ? e.message : 'invalid input'}` }] }); }
  }
  return fail(id, -32601, `method not found: ${method}`);
});
