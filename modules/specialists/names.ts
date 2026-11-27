// K-037: the specialists have professions, not personal names. Generated texts sometimes turned the Moisture Engineer into a
// person («Моисей», «Mojsije», «Moses»…). Stored conclusions are not run again: the wrong name is replaced where generated
// texts are shown (screen, translations, report). Original materials of the property are never passed through this.
const RU_FORMS: Array<[RegExp, string]> = [
  [/(?<!\p{L})Мо[иий]се(ем)(?!\p{L})/gu, 'инженером по сырости'],
  [/(?<!\p{L})Мо[иий]се(я)(?!\p{L})/gu, 'инженера по сырости'],
  [/(?<!\p{L})Мо[иий]се(ю)(?!\p{L})/gu, 'инженеру по сырости'],
  [/(?<!\p{L})Мо[иий]се(е)(?!\p{L})/gu, 'инженере по сырости'],
  [/(?<!\p{L})Мо[иий]се(й)(?!\p{L})/gu, 'инженер по сырости'],
];
const OTHER: Array<[RegExp, string]> = [
  [/(?<!\p{L})(Mojsij[ea]|Mojsej[a]?|Moisej)(?!\p{L})/gu, 'inženjer za vlagu'],
  [/(?<!\p{L})(Мојсиј[еа]|Мојсеј[а]?)(?!\p{L})/gu, 'инжењер за влагу'],
  [/(?<!\p{L})(Moses|Moisey|Moishe)(?!\p{L})/gu, 'the Moisture Engineer'],
  [/(?<![\u0590-\u05FF])משה(?![\u0590-\u05FF])/gu, 'מהנדס הרטיבות'],
];
export function professionalNames(text: string): string {
  if (!text) return text;
  let s = text;
  for (const [re, to] of [...RU_FORMS, ...OTHER]) s = s.replace(re, to);
  // a replaced name at the start of a sentence starts with a capital letter
  return s.replace(/(^|[.!?]\s+)(инженер|inženjer|инжењер|the Moisture)/g, (_m, a: string, w: string) => a + w.charAt(0).toUpperCase() + w.slice(1));
}
/** Same replacement on every string of an object (specialist views). */
export function professionalNamesDeep<T>(v: T): T {
  if (typeof v === 'string') return professionalNames(v) as unknown as T;
  if (Array.isArray(v)) return v.map(professionalNamesDeep) as unknown as T;
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, professionalNamesDeep(x)])) as T;
  return v;
}
