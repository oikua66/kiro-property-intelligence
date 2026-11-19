import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { checkProposedUml, lintPuml } from '../../scripts/uml-check';

// K-013 documentation checks: archived v0.2 unchanged, v0.3 stays PROPOSED, evidence gate for new Kiro specs.
const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), 'utf8');
const sha = (p: string) => createHash('sha256').update(readFileSync(join(root, p))).digest('hex');

function manifest(dir: string): Array<[string, string]> {
  return [...read(`${dir}/MANIFEST.md`).matchAll(/^\| ([\w.]+\.md) \| `([0-9a-f]{64})` \|$/gm)].map((m) => [m[1], m[2]]);
}

test('approved v0.2 archive and proposed v0.3 package are byte-identical to the owner packages', () => {
  for (const [dir, count] of [['docs/architecture/v0.2', 6], ['docs/architecture/v0.3-proposed', 10]] as const) {
    const rows = manifest(dir);
    assert.equal(rows.length, count, `${dir}: manifest rows`);
    for (const [f, h] of rows) assert.equal(sha(`${dir}/${f}`), h, `${dir}/${f} changed; edits go into a new package version`);
    const files = readdirSync(join(root, dir)).filter((x) => x.endsWith('.md') && x !== 'MANIFEST.md').sort();
    assert.deepEqual(files, rows.map((r) => r[0]).sort(), `${dir}: every file is listed`);
  }
});

test('v0.2 is the approved baseline and v0.3 is PROPOSED everywhere', () => {
  assert.match(read('docs/architecture/v0.2/README.md'), /Status: APPROVED WORKING BASELINE/);
  assert.match(read('docs/architecture/v0.3-proposed/README.md'), /PROPOSED \/ НЕ УТВЕРЖДЕНО/);
  const entry = read('docs/architecture/README.md');
  assert.match(entry, /\| \*\*v0\.2\*\* \| \*\*APPROVED — in force\*\*/);
  assert.match(entry, /\| v0\.3 \| \*\*PROPOSED — not binding\*\*/);
  assert.match(read('README.md'), /docs\/architecture\/README\.md/);
  for (const f of readdirSync(join(root, '.kiro/steering'))) {
    const t = read(`.kiro/steering/${f}`);
    assert.doesNotMatch(t, /v0\.3[^.\n]*\b(is|are) (approved|in force|active|binding)\b/i, `${f} must not declare v0.3 in force`);
    assert.doesNotMatch(t, /In force:[^\n]*v0\.3/i, `${f} must not declare v0.3 in force`);
  }
  assert.match(read('.kiro/steering/development-pipeline.md'), /In force: architecture package \*\*v0\.2\*\*/);
});

test('steering keeps the conformity gate and the full pipeline with evidence', () => {
  const p = read('.kiro/steering/development-pipeline.md');
  assert.match(p, /Document Conformity Gate/);
  assert.match(p, /Architecture conformity -> UML impact assessment -> Kiro Spec -> Implementation -> Tests \(\+ UML reconciliation\) -> Evidence -> MASTER acceptance/);
  assert.match(p, /EVIDENCE INCOMPLETE/);
  // earlier rules are kept, not rewritten (K-013 §0.5)
  assert.match(read('.kiro/steering/architecture.md'), /M0 Property Record v0\.1 is frozen/);
  assert.match(read('.kiro/steering/safety.md'), /Preliminary legal review is not legal advice/);
  assert.match(read('.kiro/steering/contracts.md'), /Do not silently add fields to M0/);
});

test('evidence gate: every Kiro spec from K-013 on has evidence fields, UML impact, conformity table and a build-log section', () => {
  const log = read('.kiro/evidence/build-log.md');
  const specs = readdirSync(join(root, '.kiro/specs')).filter((d) => /^k\d{3}/.test(d) && Number(d.slice(1, 4)) >= 13);
  assert.ok(specs.length >= 1, 'K-013 spec exists');
  for (const d of specs) {
    for (const f of ['requirements.md', 'design.md', 'tasks.md']) assert.ok(existsSync(join(root, '.kiro/specs', d, f)), `${d}/${f}`);
    const tasks = read(`.kiro/specs/${d}/tasks.md`), design = read(`.kiro/specs/${d}/design.md`);
    assert.match(tasks, /Evidence required:/, `${d}: tasks.md needs "Evidence required:"`);
    assert.match(tasks, /Verified by:/, `${d}: tasks.md needs "Verified by:"`);
    assert.match(design, /## UML impact/, `${d}: design.md needs a UML impact table`);
    assert.match(design, /OK|CONFLICT|NO BASIS/, `${d}: design.md needs the conformity table`);
    const id = `K-${d.slice(1, 4)}${d.slice(4).match(/^[a-z]?/)![0]}`;
    assert.match(log, new RegExp(`^## .*${id}\\b`, 'm'), `${d}: build-log needs a section for ${id}`);
  }
});

test('hooks are not claimed as working while only the plan exists', () => {
  const files = readdirSync(join(root, '.kiro/hooks')).filter((x) => x !== 'README.md');
  if (files.length === 0) assert.match(read('.kiro/hooks/README.md'), /Planned hooks/);
});

test('v0.3 UML drafts lint clean and claim nothing as implemented that does not exist', () => {
  const found = checkProposedUml();
  assert.deepEqual(found, [], found.map((f) => `${f.file}:${f.line ?? ''} ${f.message}`).join('\n'));
  assert.ok(readdirSync(join(root, 'docs/architecture/uml/proposed-v0.3')).filter((x) => x.endsWith('.puml')).length >= 5);
});

test('draft checker catches a missing PROPOSED marker, unstereotyped elements, fake endpoints and fake tables', () => {
  const tmp = mkdtempSync(join(tmpdir(), 'uml-draft-'));
  try {
    for (const d of ['api', 'modules/real', 'infra/database/neon', 'docs/architecture/uml/proposed-x']) mkdirSync(join(tmp, d), { recursive: true });
    writeFileSync(join(tmp, 'api/case.ts'), '');
    writeFileSync(join(tmp, 'infra/database/neon/1.sql'), 'create table if not exists public.real_t (\n  id uuid\n);\n');
    writeFileSync(join(tmp, 'docs/architecture/uml/proposed-x/a.puml'), [
      '@startuml a', "' draft", 'component "x" as X', 'component "/api/login" as L <<planned>>', 'component "modules/ghost" as G <<planned>>',
      'class C <<implemented>> {', '  .. existing: fake_t ..', '}', 'class D <<implemented>> {', '  x', '}', '@enduml',
    ].join('\n'));
    const msgs = checkProposedUml(tmp).map((f) => f.message).join('\n');
    assert.match(msgs, /must say PROPOSED/);
    assert.match(msgs, /without a stereotype/);
    assert.match(msgs, /\/api\/login which does not exist/);
    assert.match(msgs, /modules\/ghost does not exist/);
    assert.match(msgs, /existing table fake_t/);
    assert.match(msgs, /must name its real table/);
    assert.ok(lintPuml('x.puml', '@startuml\nclass A {\n@enduml').length > 0, 'structural lint applies to drafts');
  } finally { rmSync(tmp, { recursive: true, force: true }); }
});
