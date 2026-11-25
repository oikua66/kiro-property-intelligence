// Kiro agent hook (postToolUse): records that a calculation tool of the Little Engineer MCP server really ran.
// Writes one line per call to $KIRO_HOOK_LOG or ~/tool-use.log. Reads the hook event from stdin; never fails the agent.
import { appendFileSync } from 'node:fs';
import { homedir } from 'node:os';
let raw = '';
process.stdin.on('data', (d) => { raw += d; });
process.stdin.on('end', () => {
  try {
    const e = JSON.parse(raw || '{}');
    const line = JSON.stringify({ at: new Date().toISOString(), event: e.hook_event_name ?? 'postToolUse', tool: e.tool_name ?? null, ok: e.tool_response?.success ?? null });
    appendFileSync(process.env.KIRO_HOOK_LOG || `${homedir()}/tool-use.log`, line + '\n');
  } catch { /* a hook must never break the run */ }
  process.exit(0);
});
