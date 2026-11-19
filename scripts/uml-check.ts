// UML baseline checker (K-011). Offline, no Java needed.
// 1) Structural PlantUML lint: one @startuml/@enduml, balanced braces and quotes, closed notes/legends/groups.
// 2) Consistency with the code: every /api/* named exists and every api/*.ts is named; every modules/* dir is named;
//    every migration table appears in domain.puml as "table: <name>" and every such table exists;
//    "enum-check: table.column" states match the latest CHECK constraint in the migrations;
//    only known stereotypes are used.
// Full rendering needs PlantUML (Java + plantuml.jar), which this machine does not have; see docs/architecture/uml/README.md.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

export const STEREOTYPES = ['implemented', 'partial', 'off_by_default', 'untested_live', 'legacy', 'planned', 'roadmap', 'value', 'schema_only', 'migration_pending'];
export const REQUIRED = ['component.puml', 'domain.puml', 'sequence-intake-to-report.puml', 'state-case.puml', 'state-evidence.puml'];

export interface Finding { file: string; line?: number; message: string }

const strip = (l: string) => {
  // drop comments (' ...) outside quotes, keep text
  let out = '', q = false;
  for (const ch of l) { if (ch === '"') q = !q; if (ch === "'" && !q) break; out += ch; }
  return out;
};

export function lintPuml(file: string, text: string): Finding[] {
  const f: Finding[] = [];
  const lines = text.split('\n');
  const body = lines.map(strip);
  const nonEmpty = body.map((l, i) => [l.trim(), i] as const).filter(([l]) => l);
  if (!nonEmpty.length || !nonEmpty[0][0].startsWith('@startuml')) f.push({ file, message: 'must start with @startuml' });
  if (!nonEmpty.length || nonEmpty[nonEmpty.length - 1][0] !== '@enduml') f.push({ file, message: 'must end with @enduml' });
  if (body.filter((l) => /^\s*@startuml/.test(l)).length !== 1) f.push({ file, message: 'exactly one @startuml expected' });
  if (body.filter((l) => /^\s*@enduml/.test(l)).length !== 1) f.push({ file, message: 'exactly one @enduml expected' });
  let depth = 0, note = 0, legend = 0, block = 0;
  body.forEach((raw, i) => {
    const l = raw.trim();
    if ((l.match(/"/g) ?? []).length % 2) f.push({ file, line: i + 1, message: 'unbalanced double quote' });
    const noStr = l.replace(/"[^"]*"/g, '');
    for (const ch of noStr) { if (ch === '{') depth++; if (ch === '}') depth--; }
    if (depth < 0) { f.push({ file, line: i + 1, message: 'unexpected }' }); depth = 0; }
    if (/^note\s+(left|right|top|bottom|over)\b[^:]*$/.test(l) || /^note\s+as\s+\w+$/.test(l)) note++;
    if (/^end\s?note$/.test(l)) note--;
    if (/^legend\b/.test(l)) legend++;
    if (/^endlegend$/.test(l)) legend--;
    if (/^(alt|opt|loop|par|group|critical|break)\b/.test(l)) block++;
    if (/^end$/.test(l)) block--;
    for (const m of l.matchAll(/<<\s*([a-z_]+)\s*>>/g)) if (!STEREOTYPES.includes(m[1])) f.push({ file, line: i + 1, message: `unknown stereotype <<${m[1]}>>` });
  });
  if (depth !== 0) f.push({ file, message: `unbalanced braces (${depth})` });
  if (note !== 0) f.push({ file, message: 'unclosed note (missing "end note")' });
  if (legend !== 0) f.push({ file, message: 'unclosed legend' });
  if (block !== 0) f.push({ file, message: 'unclosed alt/opt/loop/group block' });
  return f;
}

function migrations(root: string): string {
  const dir = join(root, 'infra/database/neon');
  return readdirSync(dir).filter((x) => x.endsWith('.sql')).sort().map((x) => readFileSync(join(dir, x), 'utf8')).join('\n');
}

export function migrationTables(sql: string): string[] {
  return [...new Set([...sql.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]))].sort();
}

/** Allowed values of table.column from the LAST matching CHECK in the ordered migrations. */
export function enumValues(sql: string, table: string, col: string): string[] | null {
  const hits: Array<{ at: number; list: string }> = [];
  for (const m of sql.matchAll(new RegExp(`add constraint ${table}_${col}_check\\s+check \\(${col} in \\(([^)]*)\\)\\)`, 'g'))) hits.push({ at: m.index!, list: m[1] });
  const create = new RegExp(`create table if not exists public\\.${table} \\(([\\s\\S]*?)\\n\\);`, 'g');
  for (const m of sql.matchAll(create)) {
    const c = m[1].match(new RegExp(`\\n\\s*${col} [^\\n]*check \\(${col} in \\(([^)]*)\\)\\)`));
    if (c) hits.push({ at: m.index!, list: c[1] });
  }
  if (!hits.length) return null;
  hits.sort((a, b) => a.at - b.at);
  return [...hits[hits.length - 1].list.matchAll(/'([^']+)'/g)].map((m) => m[1]);
}

export function checkUml(root = process.cwd()): Finding[] {
  const dir = join(root, 'docs/architecture/uml');
  const out: Finding[] = [];
  if (!existsSync(dir)) return [{ file: dir, message: 'UML directory missing' }];
  const files = readdirSync(dir).filter((x) => x.endsWith('.puml'));
  for (const r of REQUIRED) if (!files.includes(r)) out.push({ file: r, message: 'required diagram missing' });
  const text: Record<string, string> = {};
  for (const x of files) { text[x] = readFileSync(join(dir, x), 'utf8'); out.push(...lintPuml(x, text[x])); }
  const all = Object.values(text).join('\n');

  // API endpoints: named ones exist, existing ones are named in the component diagram
  const apiDir = join(root, 'api');
  const apis = readdirSync(apiDir).filter((x) => x.endsWith('.ts')).map((x) => x.replace(/\.ts$/, ''));
  for (const m of all.matchAll(/\/api\/([a-z0-9_-]+)/g)) if (!apis.includes(m[1])) out.push({ file: 'uml', message: `diagram names /api/${m[1]} but api/${m[1]}.ts does not exist` });
  const comp = text['component.puml'] ?? '';
  for (const a of apis) if (!comp.includes(`/api/${a}`)) out.push({ file: 'component.puml', message: `api/${a}.ts is not shown in the component diagram` });

  // modules
  const modDir = join(root, 'modules');
  for (const d of readdirSync(modDir).filter((x) => statSync(join(modDir, x)).isDirectory())) {
    if (!comp.includes(`modules/${d}`)) out.push({ file: 'component.puml', message: `modules/${d} is not shown in the component diagram` });
  }
  for (const m of comp.matchAll(/modules\/([a-z0-9-]+(?:\/[a-z0-9.-]+)?)/g)) if (!existsSync(join(root, 'modules', m[1]))) out.push({ file: 'component.puml', message: `modules/${m[1]} does not exist` });

  // tables
  const sql = migrations(root);
  const tables = migrationTables(sql);
  const dom = text['domain.puml'] ?? '';
  const named = [...dom.matchAll(/table: (\w+)/g)].map((m) => m[1]);
  for (const t of tables) if (!named.includes(t)) out.push({ file: 'domain.puml', message: `table ${t} exists in migrations but not in the domain model` });
  for (const t of named) if (!tables.includes(t)) out.push({ file: 'domain.puml', message: `table ${t} is not created by any migration` });
  for (const t of new Set(named)) if (named.filter((x) => x === t).length > 1) out.push({ file: 'domain.puml', message: `table ${t} named twice` });

  // enum states
  for (const [file, t] of Object.entries(text)) {
    for (const m of t.matchAll(/'\s*enum-check:\s*(\w+)\.(\w+)/g)) {
      const values = enumValues(sql, m[1], m[2]);
      if (!values) { out.push({ file, message: `enum-check ${m[1]}.${m[2]}: no CHECK constraint found` }); continue; }
      const code = t.split('\n').map(strip).join('\n');
      for (const v of values) if (!new RegExp(`(^|[^\\w])${v}([^\\w]|$)`, 'm').test(code)) out.push({ file, message: `state ${v} of ${m[1]}.${m[2]} is missing` });
    }
  }
  return out;
}

/**
 * K-013: drafts for an unapproved architecture (docs/architecture/uml/proposed-*). They are not compared with the code
 * like the baseline, but they must not claim anything as implemented that does not exist.
 */
export function checkProposedUml(root = process.cwd()): Finding[] {
  const base = join(root, 'docs/architecture/uml');
  const out: Finding[] = [];
  if (!existsSync(base)) return out;
  const apis = readdirSync(join(root, 'api')).filter((x) => x.endsWith('.ts')).map((x) => x.replace(/\.ts$/, ''));
  const tables = migrationTables(migrations(root));
  // K-015: target diagrams of an approved version (v<major>.<minor>/) follow the same rules with an APPROVED header.
  for (const d of readdirSync(base).filter((x) => (x.startsWith('proposed-') || /^v\d+\.\d+$/.test(x)) && statSync(join(base, x)).isDirectory())) {
    const marker = d.startsWith('proposed-') ? 'PROPOSED' : 'APPROVED';
    for (const x of readdirSync(join(base, d)).filter((y) => y.endsWith('.puml'))) {
      const file = `${d}/${x}`;
      const text = readFileSync(join(base, d, x), 'utf8');
      out.push(...lintPuml(file, text));
      if (!new RegExp(marker).test(text.split('\n').slice(0, 4).join('\n'))) out.push({ file, message: `diagram must say ${marker} in its first lines` });
      const lines = text.split('\n');
      let cls: { stereo: string; existing: boolean; line: number } | null = null;
      lines.forEach((raw, i) => {
        const l = strip(raw).trim();
        if (/^(class|component|database|storage|cloud)\s/.test(l) && !/<<\s*[a-z_]+\s*>>/.test(l)) out.push({ file, line: i + 1, message: 'element without a stereotype (implemented/planned/roadmap …)' });
        for (const m of l.matchAll(/\/api\/([a-z0-9_-]+)/g)) if (!apis.includes(m[1])) out.push({ file, line: i + 1, message: `names /api/${m[1]} which does not exist` });
        for (const m of l.matchAll(/modules\/([a-z0-9-]+(?:\/[a-z0-9.-]+)?)/g)) if (!existsSync(join(root, 'modules', m[1]))) out.push({ file, line: i + 1, message: `modules/${m[1]} does not exist` });
        const ex = l.match(/existing:\s*([a-z_]+(?:\s*,\s*[a-z_]+)*)/);
        if (ex) {
          if (cls) cls.existing = true;
          for (const t of ex[1].split(/\s*,\s*/)) if (!tables.includes(t)) out.push({ file, line: i + 1, message: `existing table ${t} is not created by any migration` });
        }
        const c = l.match(/^class\s+\w+\s*<<\s*([a-z_]+)\s*>>\s*\{/);
        if (c) cls = { stereo: c[1], existing: false, line: i + 1 };
        if (cls && l === '}') { if (cls.stereo === 'implemented' && !cls.existing) out.push({ file, line: cls.line, message: 'implemented class must name its real table in an "existing:" line' }); cls = null; }
      });
    }
  }
  return out;
}

/** Relative markdown links in the architecture docs must point at existing files. */
export const DOC_FILES = [
  'docs/architecture/README.md', 'docs/architecture/uml/README.md', 'docs/architecture/DEVELOPMENT_PIPELINE.md', 'docs/architecture/INTEGRATION_READINESS.md',
  'docs/architecture/v0.2/MANIFEST.md', 'docs/architecture/v0.3-proposed/MANIFEST.md', 'docs/architecture/uml/proposed-v0.3/README.md',
  'docs/architecture/k013/README.md', 'docs/architecture/k013/CONFORMITY_MATRIX.md', 'docs/architecture/k013/CONTRADICTIONS.md',
  'docs/architecture/k013/UML_IMPACT.md', 'docs/architecture/k013/STEERING_PROPOSAL.md', 'docs/architecture/k013/EVIDENCE_AUDIT.md',
  'docs/architecture/v0.3-proposed/rev0-owner/MANIFEST.md', 'docs/architecture/k014/README.md', 'docs/architecture/k014/TRACEABILITY_K014.md',
  'docs/architecture/k014/RECONCILIATION.md', 'docs/architecture/k014/REVIEW_LEGAL_B2B_SEARCH.md', 'docs/architecture/k014/OWNER_DECISIONS.md',
  'docs/architecture/v0.3/MANIFEST.md', 'docs/architecture/v0.3/APPROVAL.md', 'docs/architecture/v0.3/README.md', 'docs/architecture/uml/v0.3/README.md',
  ...['01_PRODUCT_AND_SCOPE', '02_HACKATHON_COMPLIANCE', '03_ARCHITECTURE', '04_DESIGN_BRIEF_FOR_CLAUDE', '05_EXECUTION_AND_ACCEPTANCE', '06_LEGAL_AND_PRIVACY',
    '07_KIRO_CREW_EVIDENCE_AND_TASK_STANDARD', '08_CHANGE_CONTROL_AND_TRACEABILITY', '09_V02_V03_TRACEABILITY_FULL', '10_GLOSSARY_AND_MODULE_MAP'].map((f) => `docs/architecture/v0.3/${f}.md`),
];
export function checkDocLinks(root = process.cwd(), files = DOC_FILES): Finding[] {
  const out: Finding[] = [];
  for (const f of files) {
    const p = join(root, f);
    if (!existsSync(p)) { out.push({ file: f, message: 'document missing' }); continue; }
    const base = join(p, '..');
    for (const m of readFileSync(p, 'utf8').matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
      if (/^[a-z]+:/i.test(m[1])) continue;
      if (!existsSync(join(base, m[1]))) out.push({ file: f, message: `broken link ${m[1]}` });
    }
  }
  return out;
}

if (process.argv[1] && /uml-check\.ts$/.test(process.argv[1])) {
  const found = [...checkUml(), ...checkProposedUml(), ...checkDocLinks()];
  for (const x of found) console.error(`${x.file}${x.line ? `:${x.line}` : ''}: ${x.message}`);
  console.log(found.length ? `UML check: ${found.length} problem(s)` : 'UML check: ok');
  process.exit(found.length ? 1 : 0);
}
