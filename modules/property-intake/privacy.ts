/**
 * K-017 data minimization before any analysis provider (v0.3 06 §4). Masks contact data and identifiers that a
 * technical property analysis does not need. This is pseudonymisation of obvious identifiers, NOT anonymisation:
 * names, addresses and indirect identifiers can remain. Never claim more.
 */
export const MASKING_VERSION = 'mask-v0.1';

export type MaskKind = 'email' | 'phone' | 'iban' | 'card' | 'id_number' | 'url_query';
export interface MaskResult { text: string; counts: Partial<Record<MaskKind, number>> }

// Order matters: longer, more specific patterns first.
const RULES: Array<{ kind: MaskKind; re: RegExp }> = [
  { kind: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { kind: 'url_query', re: /(https?:\/\/[^\s?#]+)\?[^\s#]+/g },
  { kind: 'iban', re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g },
  { kind: 'card', re: /\b(?:\d{4}[ -]){3}\d{4}\b/g },
  // international or local phone numbers: +381 64 123 4567, 064/123-4567, (011) 123-45-67
  { kind: 'phone', re: /(?:\+\d{1,3}[\s./-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s./-]\d{2,4}(?:[\s./-]\d{2,4}){1,3}\b/g },
  // long digit runs: personal ID numbers (e.g. JMBG 13 digits), account numbers, phones without separators
  { kind: 'id_number', re: /\b\d{9,}\b/g },
];

/** Text that looks like an area, a year, a price or a floor is never a phone number. */
function looksLikeFact(s: string): boolean {
  const digits = s.replace(/\D/g, '');
  return digits.length < 7 || /^\d{1,3}([.,]\d{3})+$/.test(s.trim());
}

export function minimizeForAI(input: string): MaskResult {
  const counts: MaskResult['counts'] = {};
  let text = input;
  for (const { kind, re } of RULES) {
    let n = 0;
    text = text.replace(re, (m: string, keep?: string) => {
      if (kind === 'phone' && looksLikeFact(m)) return m;
      n++;
      return kind === 'url_query' && typeof keep === 'string' ? `${keep}?[query removed]` : `[${kind} removed]`;
    });
    if (n) counts[kind] = (counts[kind] ?? 0) + n;
  }
  return { text, counts };
}

export function mergeCounts(list: Array<MaskResult['counts']>): MaskResult['counts'] {
  const out: MaskResult['counts'] = {};
  for (const c of list) for (const [k, v] of Object.entries(c)) out[k as MaskKind] = (out[k as MaskKind] ?? 0) + (v ?? 0);
  return out;
}
