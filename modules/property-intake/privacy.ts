/**
 * Data minimization before any analysis provider (v0.3 06 §4). Masks contact data and identifiers that a technical
 * property analysis does not need. This is pseudonymisation of detected identifiers, NOT anonymisation: names without
 * a label, faces, signatures and indirect identifiers are not detected. Never claim more.
 *
 * K-018 (owner decisions D10, D11): source classes.
 *  public  — listings and open sources: property facts (address, area, price, rooms, agency name and business
 *            contacts) are kept; identifiers of private persons found in the text are masked.
 *  mixed   — register extracts, seller messages: property facts kept; data of natural persons masked.
 *  private — the user's own documents and photos: masked like mixed and NOT allowed to an external AI, because
 *            unlabelled names cannot be detected yet (no NER, no OCR, no face detection).
 * D11: the exact street address goes to an external AI only when the user marks it as needed for this research.
 */
export const MASKING_VERSION = 'mask-v0.2';

export type SourceClass = 'public' | 'private' | 'mixed';
export type MaskKind =
  | 'email' | 'phone' | 'iban' | 'card' | 'id_number' | 'url_query'
  | 'person_name' | 'birth_date' | 'document_number' | 'business_contact_kept';
export interface MaskResult { text: string; counts: Partial<Record<MaskKind, number>> }

export const CLASS_RANK: Record<SourceClass, number> = { public: 0, mixed: 1, private: 2 };
/** The stricter of two classes (a user may raise protection, never lower it). */
export const stricter = (a: SourceClass, b: SourceClass): SourceClass => (CLASS_RANK[a] >= CLASS_RANK[b] ? a : b);

const CAP = "[A-ZŠĐČĆŽА-ЯЁ][\\p{L}'’-]+";
const PERSON_LABEL = '(?:vlasni(?:k|ca)|suvlasni(?:k|ca)|ime i prezime|prodava(?:c|teljka)|kupac|owner|co-owner|full name|name of (?:the )?owner|seller name|собственник|владелец|продавец|ф\\.?\\s?и\\.?\\s?о\\.?|имя и фамилия)';
const BIRTH_LABEL = '(?:datum ro(?:đ|dj)enja|ro(?:đ|dj)en(?:a)?|date of birth|born|d\\.o\\.b\\.?|дата рождения|родил(?:ся|ась))';
const DOC_LABEL = '(?:broj li[čc]ne karte|li[čc]na karta|br\\.?\\s?lk|paso[šs]|passport(?: no\\.?)?|id card(?: no\\.?)?|паспорт|удостоверение)';
const DATE = '(?:\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4}\\.?|\\d{4}-\\d{2}-\\d{2})';

// Order matters: labelled personal data first (so the value is not half-masked by the number rules), then contacts.
const RULES: Array<{ kind: MaskKind; re: RegExp; keepLabel?: boolean }> = [
  // a form field "Owner: …" (colon required, so "the seller says …" is not touched): the value up to the next delimiter
  { kind: 'person_name', re: new RegExp(`(${PERSON_LABEL}\\s*[:\\-–]\\s*)([^\\s\\[][^\\n,;()]{0,60}?)(?=\\s*(?:[\\n,;()]|\\.(?:\\s|$)|$))`, 'giu'), keepLabel: true },
  // two capitalised words right after a person label without a colon ("vlasnik Petar Petrović")
  { kind: 'person_name', re: new RegExp(`(\\b${PERSON_LABEL}\\s+)(${CAP}\\s+${CAP})`, 'gu'), keepLabel: true },
  { kind: 'birth_date', re: new RegExp(`(${BIRTH_LABEL}\\s*[:\\-–]?\\s*)(${DATE})`, 'giu'), keepLabel: true },
  { kind: 'document_number', re: new RegExp(`(${DOC_LABEL}\\s*(?:no\\.?|br\\.?|№|number|broj)?\\s*[:\\-–]?\\s*)((?=[A-Z0-9 -]*\\d)[A-Z0-9][A-Z0-9 -]{4,15}[A-Z0-9])`, 'giu'), keepLabel: true },
  { kind: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g },
  { kind: 'url_query', re: /(https?:\/\/[^\s?#]+)\?[^\s#]+/g },
  { kind: 'iban', re: /\b[A-Z]{2}\d{2}(?:[ ]?[A-Z0-9]{4}){3,7}(?:[ ]?[A-Z0-9]{1,3})?\b/g },
  { kind: 'card', re: /\b(?:\d{4}[ -]){3}\d{4}\b/g },
  // international or local phone numbers: +381 64 123 4567, 064/123-4567, (011) 123-45-67
  { kind: 'phone', re: /(?:\+\d{1,3}[\s./-]?)?(?:\(\d{2,4}\)|\d{2,4})[\s./-]\d{2,4}(?:[\s./-]\d{2,4}){1,3}\b/g },
  // long digit runs: personal ID numbers (e.g. JMBG 13 digits), account numbers, phones without separators
  { kind: 'id_number', re: /\b\d{9,}\b/g },
];

/** Words that make a nearby contact an agency's business contact (kept in public sources, D10). */
const BUSINESS = /(agencij|agency|agent\b|nekretnin|real estate|realty|d\.?o\.?o\.?|\bdoo\b|ltd|агентств|риелт|недвижимост)/i;

/** The nearest preceding context names an agency, and no person label comes after it. */
function isBusinessContext(before: string): boolean {
  const last = (re: RegExp) => { let i = -1; for (const m of before.matchAll(new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g'))) i = m.index ?? i; return i; };
  const b = last(BUSINESS), p = last(new RegExp(PERSON_LABEL, 'iu'));
  return b >= 0 && b > p;
}

/** Text that looks like an area, a year, a price or a floor is never a phone number. */
function looksLikeFact(s: string): boolean {
  const digits = s.replace(/\D/g, '');
  return digits.length < 7 || /^\d{1,3}([.,]\d{3})+$/.test(s.trim());
}

function mask(input: string, cls: SourceClass): MaskResult {
  const counts: MaskResult['counts'] = {};
  let text = input;
  for (const { kind, re, keepLabel } of RULES) {
    let n = 0, kept = 0;
    text = text.replace(re, (...args: unknown[]) => {
      const m = String(args[0]);
      const offset = Number(args[args.length - 2]);
      const whole = String(args[args.length - 1]);
      if (kind === 'phone' && looksLikeFact(m)) return m;
      if ((kind === 'email' || kind === 'phone') && cls === 'public' && isBusinessContext(whole.slice(Math.max(0, offset - 80), offset))) { kept++; return m; }
      n++;
      if (keepLabel) return `${String(args[1])}[${kind.replace('_', ' ')} removed]`;
      return kind === 'url_query' && typeof args[1] === 'string' ? `${args[1]}?[query removed]` : `[${kind} removed]`;
    });
    if (n) counts[kind] = (counts[kind] ?? 0) + n;
    if (kept) counts.business_contact_kept = (counts.business_contact_kept ?? 0) + kept;
  }
  return { text, counts };
}

/** K-017 behaviour kept for callers that have no class: treated as mixed (persons masked, facts kept). */
export function minimizeForAI(input: string): MaskResult { return mask(input, 'mixed'); }

export type PdStatus = 'clear' | 'findings' | 'blocked';
export interface Protection extends MaskResult { sourceClass: SourceClass; pdStatus: PdStatus; aiAllowed: boolean; reasons: string[] }

/**
 * Protected working copy of one text and the decision whether it may go to an external AI.
 * Not allowed when: the class is private (names without labels, signatures, faces are not detected), or a person
 * label remains whose value could not be masked.
 */
export function protectText(input: string, cls: SourceClass): Protection {
  const r = mask(input, cls);
  const reasons: string[] = [];
  if (cls === 'private') reasons.push('private_material');
  // "Owner: <something that is not a mask>" left in the copy: the value was not recognised as a name.
  if (new RegExp(`${PERSON_LABEL}\\s*[:\\-–]\\s*(?!\\[)\\S`, 'iu').test(r.text)) reasons.push('unresolved_person_label');
  const found = Object.entries(r.counts).some(([k, v]) => k !== 'business_contact_kept' && (v ?? 0) > 0);
  const pdStatus: PdStatus = reasons.length ? 'blocked' : found ? 'findings' : 'clear';
  return { ...r, sourceClass: cls, pdStatus, aiAllowed: pdStatus !== 'blocked', reasons };
}

const STREET = /(?:\b(?:ul\.|ulica|bulevar|bul\.|trg|street|st\.|avenue|ave\.|road|rd\.)|(?:^|\s)(?:ул\.|улица|проспект|пр-т|пр\.|бульвар))\s*[\p{L}.'’ -]{2,40}?\s+\d+[a-zа-я]?(?:\/\d+)?/giu;
const ADDRESS_LINE = /((?:adresa|address|адрес)\s*[:\-–]\s*)[^\n,;]*\d+[^\n,;]*/giu;

/** D11: the copy for an external AI without the exact street address (city and area stay). */
export function withholdAddress(input: string): { text: string; withheld: number } {
  let n = 0;
  const text = input.replace(ADDRESS_LINE, (_m, label: string) => { n++; return `${label}[street address withheld]`; })
    .replace(STREET, () => { n++; return '[street address withheld]'; });
  return { text, withheld: n };
}

export function mergeCounts(list: Array<MaskResult['counts']>): MaskResult['counts'] {
  const out: MaskResult['counts'] = {};
  for (const c of list) for (const [k, v] of Object.entries(c)) out[k as MaskKind] = (out[k as MaskKind] ?? 0) + (v ?? 0);
  return out;
}
