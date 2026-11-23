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

test('approved v0.2 archive and v0.3 rev0 owner original are byte-identical to the owner packages', () => {
  for (const [dir, count] of [['docs/architecture/v0.2', 6], ['docs/architecture/v0.3-proposed/rev0-owner', 10]] as const) {
    const rows = manifest(dir);
    assert.equal(rows.length, count, `${dir}: manifest rows`);
    for (const [f, h] of rows) assert.equal(sha(`${dir}/${f}`), h, `${dir}/${f} changed; edits go into a new package version`);
    const files = readdirSync(join(root, dir)).filter((x) => x.endsWith('.md') && x !== 'MANIFEST.md').sort();
    assert.deepEqual(files, rows.map((r) => r[0]).sort(), `${dir}: every file is listed`);
  }
});

test('v0.3 rev2 is the only architecture in force; rev1 and v0.2 are history; history keeps its own status', () => {
  // v0.2 content unchanged (hash test above); only its manifest is marked archived
  assert.match(read('docs/architecture/v0.2/README.md'), /Status: APPROVED WORKING BASELINE/, 'v0.2 content is history, unchanged');
  assert.match(read('docs/architecture/v0.2/MANIFEST.md'), /^# Architecture package v0\.2 — ARCHIVED/m);
  assert.match(read('docs/architecture/v0.3-proposed/MANIFEST.md'), /HISTORY \(K-015, 2026-11-19\)/);
  assert.match(read('docs/architecture/v0.3-rev1/MANIFEST.md'), /^# Architecture v0\.3 rev1 — HISTORY/m);
  const entry = read('docs/architecture/README.md');
  assert.match(entry, /\| \*\*v0\.3 rev2\*\* \| \*\*APPROVED — in force\*\*/);
  assert.match(entry, /\| v0\.3 rev1 \| history/);
  assert.match(entry, /\| v0\.2 \| \*\*ARCHIVED\*\*/);
  assert.equal((entry.match(/in force\*\*/g) ?? []).length, 1, 'exactly one version in force');
  const rootReadme = read('README.md');
  assert.match(rootReadme, /docs\/architecture\/README\.md/);
  assert.match(rootReadme, /Architecture in force: \*\*v0\.3 rev2\*\*/);
  assert.doesNotMatch(rootReadme, /v0\.3 is PROPOSED/);
  for (const f of readdirSync(join(root, '.kiro/steering'))) {
    const t = read(`.kiro/steering/${f}`);
    assert.doesNotMatch(t, /in force:\s*(architecture\s*(package\s*)?)?(\*\*)?v0\.2/i, `${f} must not declare v0.2 in force`);
    assert.doesNotMatch(t, /in force:\s*(architecture\s*)?(\*\*)?v0\.3 rev1/i, `${f} must not declare rev1 in force`);
    assert.doesNotMatch(t, /v0\.3[^.\n]*\b(is|are) (PROPOSED|not binding)\b/i, `${f}: stale PROPOSED wording`);
    assert.doesNotMatch(t, /Judging deployment: fixed SHA/, `${f}: judging deployment removed in rev2`);
  }
  assert.match(read('.kiro/steering/development-pipeline.md'), /In force: architecture \*\*v0\.3 rev2\*\*, APPROVED by the owner on 2026-11-21/);
  assert.match(read('.kiro/steering/architecture.md'), /Architecture in force: v0\.3 rev2, APPROVED 2026-11-21/);
});

test('K-015 history: v0.3 rev1 (kept in v0.3-rev1/) equals the approved candidate except the status lines; both hash-pinned', () => {
  const cand = 'docs/architecture/v0.3-proposed', appr = 'docs/architecture/v0.3-rev1';
  const candRows = [...read(`${appr}/APPROVAL.md`).matchAll(/^\| ([\w.]+\.md) \| `([0-9a-f]{64})` \|$/gm)].map((m) => [m[1], m[2]]);
  assert.equal(candRows.length, 11, 'approved candidate hashes');
  for (const [f, h] of candRows) assert.equal(sha(`${cand}/${f}`), h, `${cand}/${f}: the approved candidate must not change`);
  const rows = manifest(appr);
  assert.equal(rows.length, 12, 'rev1 files + its APPROVAL');
  for (const [f, h] of rows) assert.equal(sha(`${appr}/${f}`), h, `${appr}/${f}: rev1 history is read-only`);
  const textRows = rows.filter((r) => r[0] !== 'APPROVAL.md');
  const allowed = new Set([
    '> **Статус: PROPOSED rev1 (K-014). Не действует до утверждения владельцем. Действует v0.2.**',
    '**Дата:** 19 ноября 2026. **Статус:** `PROPOSED / НЕ УТВЕРЖДЕНО`.  ',
    '# 03 — Целевая техническая архитектура (не утверждённый проект)',
    '**Статус:** ПРОЕКТ ДЛЯ СОГЛАСОВАНИЯ. Не заменяет утверждённый пакет v0.2.  ',
  ]);
  for (const [f] of textRows) {
    const a = read(`${appr}/${f}`).split('\n'), c = read(`${cand}/${f}`).split('\n');
    assert.equal(a.length, c.length, `${f}: same number of lines`);
    c.forEach((line, i) => { if (line !== a[i]) assert.ok(allowed.has(line), `${f}:${i + 1} changed outside status lines: ${line.slice(0, 80)}`); });
    assert.match(a.slice(0, 4).join('\n'), /Статус: APPROVED — v0\.3 rev1, утверждено владельцем 2026-11-19 \(K-015\)/, `${f}: APPROVED banner`);
    assert.doesNotMatch(a.join('\n'), /Не действует до утверждения/, `${f}: stale PROPOSED banner`);
  }
});

test('K-015/K-018: owner decision register records rev1 with Q1–Q8 and rev2 with R1–R8', () => {
  const t = read('docs/architecture/v0.3/APPROVAL.md');
  assert.match(t, /Your Little Engineer Architecture v0\.3 rev1 — APPROVED/);
  assert.match(t, /\| Дата \| 2026-11-19 \|/);
  for (let i = 1; i <= 8; i++) assert.match(t, new RegExp(`^\\| Q${i} \\| \\S`, 'm'), `Q${i} recorded`);
  assert.match(t, /28 ноября 2026/, 'Q3 freeze date');
  assert.match(t, /Your Little Engineer Architecture v0\.3 rev2 — APPROVED, действует/);
  assert.match(t, /\| Дата \| 2026-11-21 \|/);
  for (let i = 1; i <= 8; i++) assert.match(t, new RegExp(`^\\| R${i} \\| \\S`, 'm'), `R${i} recorded`);
});

test('v0.3 rev2 is hash-pinned, marked APPROVED, every changed file carries rev2 marks, and nothing approved is dropped', () => {
  const dir = 'docs/architecture/v0.3', prev = 'docs/architecture/v0.3-rev1';
  const rows = manifest(dir);
  assert.equal(rows.length, 11);
  for (const [f, h] of rows) assert.equal(sha(`${dir}/${f}`), h, `${dir}/${f}: rev2 text is locked; changes need an owner decision and a new revision`);
  assert.deepEqual(readdirSync(join(root, dir)).filter((x) => x.endsWith('.md') && !['MANIFEST.md', 'APPROVAL.md'].includes(x)).sort(), rows.map((r) => r[0]).sort());
  assert.match(read(`${dir}/MANIFEST.md`), /^# Architecture v0\.3 rev2 — APPROVED \(in force\)/m);
  for (const [f] of rows) {
    const t = read(`${dir}/${f}`);
    assert.match(t.split('\n').slice(0, 4).join('\n'), /Статус: APPROVED — v0\.3 rev2, решение владельца 2026-11-21 \(K-018\)/, `${f}: rev2 banner`);
    assert.doesNotMatch(t, /Не действует до утверждения/, `${f}: stale PROPOSED banner`);
    const body = (s: string) => s.split('\n').slice(4).join('\n');
    if (body(t) !== body(read(`${prev}/${f}`))) assert.match(body(t), /rev2/, `${f}: changed without a rev2 mark`);
  }
  const all = rows.map(([f]) => read(`${dir}/${f}`)).join('\n');
  // R1–R8: removed requirements are gone from the text in force
  assert.doesNotMatch(all, /\*\*Judging:\*\* фиксированный SHA/, 'no judging deployment');
  assert.doesNotMatch(all, /data-minimization перед AI \(с тестом на PII\)/, 'no mandatory PII test');
  assert.doesNotMatch(all, /\| Privacy-фильтр перед AI \| нет \| обязательно/, 'no mandatory privacy filter');
  assert.doesNotMatch(all, /^5\. Никаких push, production\/preview deploy/m, 'CI/CD instead of manual deploy approval');
  // roadmap, B2B, agencies, experts, legal screening, M12 stay
  for (const term of ['Agency Portal', 'Reusable Property Intelligence', 'M11', 'M12', 'экспертов', 'B2B', 'Roadmap']) assert.ok(all.includes(term), `kept: ${term}`);
});

test('v0.3 rev1: every file carries the PROPOSED banner, is listed in the manifest, and no file claims approval', () => {
  const dir = 'docs/architecture/v0.3-proposed';
  const files = readdirSync(join(root, dir)).filter((x) => x.endsWith('.md') && x !== 'MANIFEST.md').sort();
  assert.equal(files.length, 11, 'rev1 = README + 01–10');
  const man = read(`${dir}/MANIFEST.md`);
  assert.match(man, /PROPOSED — approval candidate/);
  for (const f of files) {
    const t = read(`${dir}/${f}`);
    assert.match(t.split('\n').slice(0, 4).join('\n'), /Статус: PROPOSED rev1 \(K-014\)\. Не действует до утверждения владельцем\. Действует v0\.2\./, `${f}: rev1 banner`);
    assert.ok(man.includes(`| ${f} |`), `${f} listed in rev1 manifest`);
    for (const line of t.split('\n')) {
      if (/Статус/i.test(line) && /(APPROVED|УТВЕРЖДЕНО)/.test(line)) assert.match(line, /НЕ УТВЕРЖДЕНО/, `${f}: status line claims approval: ${line}`);
    }
  }
});

test('traceability K-014: every v0.2 ID from 09, every gap and every contradiction has a status and nothing is lost', () => {
  const src = read('docs/architecture/v0.3-proposed/rev0-owner/09_V02_V03_TRACEABILITY_FULL.md');
  const ids = [...new Set([...src.matchAll(/^\| ([PHADER]\d\d) \|/gm)].map((m) => m[1]))];
  assert.equal(ids.length, 80, '80 IDs in sections A–F');
  const all = [...ids, ...Array.from({ length: 10 }, (_, i) => `G-${String(i + 1).padStart(2, '0')}`), ...Array.from({ length: 12 }, (_, i) => `C-${String(i + 1).padStart(2, '0')}`)];
  const tr = read('docs/architecture/k014/TRACEABILITY_K014.md');
  const allowed = /^(СОХРАНИТЬ|УТОЧНИТЬ|ИЗМЕНИТЬ|ДОБАВИТЬ|ROADMAP|ВОССТАНОВЛЕНО|ЗАКРЫТО ДОКУМЕНТАЛЬНО)/;
  for (const id of all) {
    const row = tr.split('\n').find((l) => l.startsWith(`| ${id} |`));
    assert.ok(row, `${id} missing in TRACEABILITY_K014.md`);
    const cells = row!.split('|').map((c) => c.trim());
    assert.match(cells[2], allowed, `${id}: status`);
    assert.ok(cells[3].length > 0, `${id}: place in rev1`);
    assert.equal(cells[4], 'нет', `${id}: unexplained loss`);
  }
  const rec = read('docs/architecture/k014/RECONCILIATION.md');
  for (let i = 1; i <= 12; i++) assert.match(rec, new RegExp(`^\\| C-${String(i).padStart(2, '0')} \\|`, 'm'));
  const rev1 = read('docs/architecture/v0.3-proposed/09_V02_V03_TRACEABILITY_FULL.md');
  for (const id of all.slice(80)) assert.ok(rev1.includes(`| ${id} |`), `${id} in 09 rev1 sections K/L`);
});

test('rev1 keeps every rev0 line verbatim (changes are additions only)', () => {
  const dir = 'docs/architecture/v0.3-proposed';
  for (const [f] of manifest(`${dir}/rev0-owner`)) {
    const rev1 = read(`${dir}/${f}`);
    for (const line of read(`${dir}/rev0-owner/${f}`).split('\n').filter((l) => l.trim())) {
      assert.ok(rev1.includes(line), `${f}: rev0 line lost or edited: ${line.slice(0, 80)}`);
    }
  }
});

test('glossary and M0–M12 map are complete', () => {
  const g = read('docs/architecture/v0.3-proposed/10_GLOSSARY_AND_MODULE_MAP.md');
  for (const term of ['User', 'Account', 'Organization', 'Client Portfolio', 'Property', 'Inspection Case', 'Evidence', 'Report', 'Redistributable Report', 'AI Analysis', 'Legal Screening']) {
    assert.match(g, new RegExp(`^\\| \\*\\*${term}\\*\\* \\|`, 'm'), `glossary: ${term}`);
  }
  for (let i = 0; i <= 12; i++) assert.match(g, new RegExp(`^\\| M${i} \\|`, 'm'), `module map: M${i}`);
});

test('steering keeps the conformity gate and the full pipeline with evidence', () => {
  const p = read('.kiro/steering/development-pipeline.md');
  assert.match(p, /MANDATORY — DOCUMENT CONFORMITY GATE/);
  assert.match(p, /Architecture conformity -> UML impact assessment -> Kiro Spec -> Implementation -> Tests \(\+ UML reconciliation\) -> Evidence -> MASTER acceptance/);
  assert.match(p, /Kiro Crew never edits the approved architecture/);
  assert.match(p, /EVIDENCE INCOMPLETE/);
  const ev = read('.kiro/steering/evidence-policy.md');
  assert.match(ev, /EVIDENCE INCOMPLETE/);
  assert.match(ev, /Never invent session IDs/);
  assert.match(ev, /never rewritten/);
  assert.match(read('.kiro/steering/privacy.md'), /never fill these in by guessing/);
  assert.match(read('.kiro/steering/safety.md'), /no real or simulated successful payment/);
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
    // KCF-001 (K-018 rework 3): user-facing specs from K-018 on trace requirement -> criterion -> code -> published check
    if (Number(d.slice(1, 4)) >= 18) assert.match(design, /\| Ref \| Requirement \(document §\) \| Acceptance criterion \| Code component \| Published check \|/, `${d}: design.md needs the traceable gate table`);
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
  assert.equal(readdirSync(join(root, 'docs/architecture/uml/v0.3')).filter((x) => x.endsWith('.puml')).length, 5, 'K-015 target diagrams');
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
