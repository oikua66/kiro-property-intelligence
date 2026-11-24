#!/usr/bin/env node
// Translation completeness check (used by the Kiro hook `translation-completeness`): every UI text key that exists in one
// language dictionary of modules/inspection-case/ui.ts must exist in all four (ru, sr, en, he). Exit 1 and list gaps.
import { readFileSync } from 'node:fs';

const src = readFileSync(new URL('../modules/inspection-case/ui.ts', import.meta.url), 'utf8');
const dicts = [...src.matchAll(/var (T[A-Z]?)=\{\n([\s\S]*?)\n\};/g)];
let gaps = 0;
for (const [, name, body] of dicts) {
  const keys = {};
  for (const lang of ['ru', 'sr', 'en', 'he']) {
    const line = body.split('\n').find((l) => l.startsWith(` ${lang}:{`));
    if (!line) continue;
    keys[lang] = new Set([...line.matchAll(/[{,]([A-Za-z_][A-Za-z0-9_]*):/g)].map((m) => m[1]));
  }
  const langs = Object.keys(keys);
  if (langs.length < 2) continue;
  const all = new Set(langs.flatMap((l) => [...keys[l]]));
  for (const k of all) for (const l of langs) if (!keys[l].has(k)) { gaps++; console.log(`${name}: "${k}" missing in ${l}`); }
}
console.log(gaps ? `\n${gaps} missing translations` : `translations complete (${dicts.length} dictionaries, ru/sr/en/he)`);
process.exit(gaps ? 1 : 0);
