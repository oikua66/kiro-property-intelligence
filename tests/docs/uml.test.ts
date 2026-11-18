import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkDocLinks, checkUml, enumValues, lintPuml, migrationTables } from '../../scripts/uml-check';

test('UML baseline is consistent with the code (endpoints, modules, tables, status values)', () => {
  const found = [...checkUml(), ...checkDocLinks()];
  assert.deepEqual(found, [], found.map((f) => `${f.file}: ${f.message}`).join('\n'));
});

test('lint catches broken PlantUML structure and unknown stereotypes', () => {
  const msgs = (t: string) => lintPuml('x.puml', t).map((f) => f.message);
  assert.ok(msgs('class A {').some((m) => /@startuml/.test(m)));
  assert.ok(msgs('@startuml\nclass A {\n@enduml').some((m) => /braces/.test(m)));
  assert.ok(msgs('@startuml\nnote right of A\nhello\n@enduml').some((m) => /end note/.test(m)));
  assert.ok(msgs('@startuml\nalt x\nA -> B\n@enduml').some((m) => /unclosed alt/.test(m)));
  assert.ok(msgs('@startuml\ncomponent A <<magic>>\n@enduml').some((m) => /unknown stereotype/.test(m)));
  assert.ok(msgs('@startuml\nA -> B : "x\n@enduml').some((m) => /quote/.test(m)));
  assert.deepEqual(msgs("@startuml\n' a {comment} with ' quotes\nclass A <<planned>> {\n  x\n}\n@enduml"), []);
});

test('migration parsing: tables and the latest CHECK constraint win', () => {
  const sql = `create table if not exists public.t (\n  id uuid,\n  status text not null check (status in ('a','b'))\n);\n` +
    `alter table public.t add constraint t_status_check check (status in ('c','d'));`;
  assert.deepEqual(migrationTables(sql), ['t']);
  assert.deepEqual(enumValues(sql, 't', 'status'), ['c', 'd']);
  assert.equal(enumValues(sql, 't', 'kind'), null);
});
