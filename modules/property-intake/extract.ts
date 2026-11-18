import type { Citation, Claim, ClaimStatus, FieldName, IntakeSourceInput, IntakeSourceRecord } from './types';

/**
 * Deterministic extraction from listing/seller/register text (EN, SR Latin, RU) and structured fields.
 * Every claim keeps the exact quote it came from. Nothing is added that the text does not say.
 */

type Rule = { field: FieldName; re: RegExp; value: (m: RegExpMatchArray) => string | number | boolean };

const num = (s: string) => Number(s.replace(',', '.'));
const words = (re: string) => new RegExp(re, 'iu');

const RULES: Rule[] = [
  // type
  { field: 'property_type', re: words('\\b(apartment|flat|stan|квартир[аы])\\b'), value: () => 'apartment' },
  { field: 'property_type', re: words('\\b(detached house|family house|house|porodična kuća|kuća|частный дом|дом)\\b'), value: () => 'house' },
  { field: 'subtype', re: words('\\b(detached|samostojeć\\w*|отдельно стоящ\\w*)\\b'), value: () => 'detached' },
  { field: 'subtype', re: words('\\b(multi-unit|apartment building|stambena zgrada|zgrad[ia]|многоквартирн\\w*)\\b'), value: () => 'unit in a multi-unit building' },
  // sizes
  { field: 'area_m2', re: words('(\\d{2,4}(?:[.,]\\d)?)\\s?(?:m2|m²|kvm|кв\\.?\\s?м)(?!\\s*(?:plot|placa|участ|lot))'), value: (m) => num(m[1]) },
  { field: 'plot_m2', re: words('(?:plot|lot|plac|placa|участ\\w*)[^\\d\\n]{0,15}(\\d{2,6})\\s?(?:m2|m²|кв\\.?\\s?м)'), value: (m) => num(m[1]) },
  { field: 'plot_m2', re: words('(\\d{2,6})\\s?(?:m2|m²)\\s+(?:plot|lot|placa|plac)'), value: (m) => num(m[1]) },
  { field: 'rooms', re: words('(\\d{1,2})[\\s-]?(?:rooms?|sob[ae]|комнат\\w*)'), value: (m) => Number(m[1]) },
  { field: 'year_built', re: words('(?:built(?: in)?|izgrađen\\w*|godina izgradnje:?|построен\\w*|year built:?)\\s*(?:u|in|в)?\\s*(1[89]\\d\\d|20\\d\\d)'), value: (m) => Number(m[1]) },
  // floors
  { field: 'unit_floor', re: words('(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:floor|sprat)\\s*(?:of|od|/)\\s*(\\d{1,2})'), value: (m) => Number(m[1]) },
  { field: 'building_floors', re: words('(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:floor|sprat)\\s*(?:of|od|/)\\s*(\\d{1,2})'), value: (m) => Number(m[2]) },
  { field: 'unit_floor', re: words('(\\d{1,2})\\.?\\s*sprat\\s*(?:od|/)\\s*(\\d{1,2})'), value: (m) => Number(m[1]) },
  { field: 'building_floors', re: words('(\\d{1,2})\\.?\\s*sprat\\s*(?:od|/)\\s*(\\d{1,2})'), value: (m) => Number(m[2]) },
  { field: 'unit_floor', re: words('этаж\\s*(\\d{1,2})\\s*(?:из|/)\\s*(\\d{1,2})'), value: (m) => Number(m[1]) },
  { field: 'building_floors', re: words('этаж\\s*(\\d{1,2})\\s*(?:из|/)\\s*(\\d{1,2})'), value: (m) => Number(m[2]) },
  { field: 'house_floors', re: words('\\b(two|2)[\\s-]?(?:storey|story|floor)s?\\b|\\b(?:dvospratn\\w*|spratnost:?\\s*p\\+1)\\b'), value: () => 2 },
  { field: 'house_floors', re: words('\\b(one|1|single)[\\s-]?(?:storey|story)\\b|\\bprizemn\\w* kuća\\b'), value: () => 1 },
  // building / features
  { field: 'elevator', re: words('\\b(no (?:elevator|lift)|without (?:elevator|lift)|bez lifta|без лифта)\\b'), value: () => false },
  { field: 'elevator', re: words('(?<!no |without |bez )\\b(elevator|lift(?!a)|ima lift|с лифтом)\\b'), value: () => true },
  { field: 'balcony', re: words('\\b(no balcony|bez terase|bez balkona|без балкона)\\b'), value: () => false },
  { field: 'balcony', re: words('(?<!no |bez )\\b(balcony|loggia|terrace|terasa|terasom|balkon\\w*|лоджи\\w*|балкон\\w*)\\b'), value: () => true },
  { field: 'basement', re: words('\\b(basement|cellar|podrum\\w*|подвал\\w*)\\b'), value: () => true },
  { field: 'attic', re: words('\\b(attic|potkrovlj\\w*|tavan\\w*|чердак\\w*|мансард\\w*)\\b'), value: () => true },
  { field: 'garage', re: words('\\b(garage|garaž\\w*|гараж\\w*)\\b'), value: () => true },
  { field: 'parking', re: words('\\b(parking(?: space| spot)?|parking mesto|паркинг\\w*|парковк\\w*)\\b'), value: () => true },
  // systems
  { field: 'heating', re: words('\\b(district heating|central heating \\(district\\)|centralno grejanje|cg\\b|центральное отопление)'), value: () => 'district heating' },
  { field: 'heating', re: words('\\b(gas boiler|gas heating|gasni kotao|grejanje na gas|газов\\w* котел|газовое отопление)'), value: () => 'gas boiler' },
  { field: 'heating', re: words('\\b(heat pump|toplotna pumpa|тепловой насос)'), value: () => 'heat pump' },
  { field: 'heating', re: words('\\b(wood stove|solid fuel|čvrsto gorivo|na drva|дров\\w*)'), value: () => 'solid fuel' },
  { field: 'heating', re: words('\\b(electric heating|ta peć|струјно грејање|električno grejanje|электрическ\\w* отоплени\\w*)'), value: () => 'electric' },
  { field: 'roof_type', re: words('\\b(flat roof|ravan krov|плоская кровля)'), value: () => 'flat roof' },
  { field: 'roof_type', re: words('\\b(tiled roof|tile roof|crep|crepom|черепиц\\w*)'), value: () => 'pitched, tiled' },
  { field: 'roof_type', re: words('\\b(metal roof|lim(?:eni)? krov|металлочерепиц\\w*)'), value: () => 'metal sheet' },
  { field: 'roof_renovated', re: words('(?:new roof|roof (?:was )?(?:replaced|renovated|redone)|novi krov|krov (?:je )?(?:zamenjen|renoviran|rađen)|новая крыша|крышу меняли)(?:[^.\\n]{0,25}?(19\\d\\d|20\\d\\d))?'), value: (m) => (m[1] ? Number(m[1]) : true) },
  { field: 'foundation', re: words('\\b(concrete (?:strip )?foundation|betonski temelj\\w*|ленточн\\w* фундамент)'), value: () => 'concrete foundation' },
  { field: 'water_supply', re: words('\\b(city water|mains water|gradski vodovod|gradska voda|городской водопровод)'), value: () => 'city supply' },
  { field: 'water_supply', re: words('\\b(own well|water well|bunar\\w*|колодец|скважин\\w*)'), value: () => 'private well' },
  { field: 'sewage', re: words('\\b(septic tank|septička jama|septik|септик)'), value: () => 'septic tank' },
  { field: 'sewage', re: words('\\b(city sewer|mains sewer|gradska kanalizacija|kanalizacija|городская канализация)'), value: () => 'city sewer' },
  { field: 'electricity', re: words('\\b(three[- ]phase|trofazn\\w*|трехфазн\\w*)'), value: () => 'three-phase supply' },
  { field: 'electricity', re: words('\\b(new wiring|rewired|nova elektroinstalacija|новая проводка)'), value: () => 'rewired (claimed)' },
  { field: 'windows', re: words('\\b(pvc windows|new windows|pvc stolarija|nova stolarija|aluminijumska stolarija|пластиков\\w* окна|новые окна)'), value: (m) => m[1].toLowerCase() },
  { field: 'facade', re: words('\\b(insulated facade|external insulation|demit fasada|fasada sa izolacijom|утепленный фасад)'), value: () => 'insulated facade' },
  { field: 'renovation', re: words('\\b(fully renovated|renovated in (?:19|20)\\d\\d|completely refurbished|renoviran\\w*|kompletno renoviran\\w*|после ремонта|с ремонтом)\\b'), value: (m) => m[1] },
  { field: 'leaks_claim', re: words('\\b(no (?:leaks|damp(?:ness)?|moisture)|never (?:leaked|had damp)|nema vlage|bez vlage|nikad(?:a)? nije prokišnjavao|нет протечек|никогда не протекал\\w*)'), value: (m) => m[1] },
  { field: 'asking_price', re: words('(?:price|cena|цена)[^\\d\\n]{0,10}(\\d{2,3}[ .,]?\\d{3})\\s?(?:eur|€|евро)'), value: (m) => `${m[1].replace(/[ .,]/g, '')} EUR (asking)` },
  { field: 'energy_certificate', re: words('\\b(energy (?:certificate|class|passport)|energetski pasoš|energetski razred|энергетический (?:паспорт|класс))[:\\s]*([a-g][+]?)?'), value: (m) => (m[2] ? m[2].toUpperCase() : true) },
  { field: 'permits', re: words('\\b(use permit|occupancy permit|registered|upotrebna dozvola|legalizovan\\w*|uknjižen\\w*|разрешение на эксплуатацию)'), value: (m) => m[1].toLowerCase() },
  { field: 'building_management', re: words('\\b(building manager|homeowners association|upravnik zgrade|stambena zajednica|управляющая компания|тсж)\\b'), value: (m) => m[1].toLowerCase() },
];

/** The status a source can give. Marketing text and seller words are claims; a register extract is a record. */
export function statusForSource(kind: IntakeSourceInput['kind']): Exclude<ClaimStatus, 'unknown' | 'inferred'> {
  return kind === 'official_record' ? 'confirmed' : 'reported';
}

/** Short quote around a match, trimmed to the sentence. */
function quoteOf(text: string, index: number, length: number): string {
  const start = Math.max(0, text.lastIndexOf('.', index) + 1, text.lastIndexOf('\n', index) + 1);
  const endDot = text.slice(index + length).search(/[.\n]/);
  const end = endDot === -1 ? text.length : index + length + endDot;
  const q = text.slice(start, end).trim();
  return q.length > 160 ? text.slice(index, index + length).trim() : q;
}

export function extractFromText(sourceId: string, kind: IntakeSourceInput['kind'], text: string): Claim[] {
  const status = statusForSource(kind);
  const out: Claim[] = [];
  const seen = new Set<string>();
  for (const rule of RULES) {
    const m = text.match(rule.re);
    if (!m || m.index === undefined) continue;
    const key = rule.field;
    if (seen.has(key)) continue; // first rule for a field wins inside one source
    seen.add(key);
    const citation: Citation = { sourceId, quote: quoteOf(text, m.index, m[0].length) };
    out.push({ field: rule.field, value: rule.value(m), status, citations: [citation] });
  }
  return out;
}

const STRUCTURED: Partial<Record<string, FieldName>> = {
  type: 'property_type', property_type: 'property_type', subtype: 'subtype', country: 'country', city: 'city',
  area_m2: 'area_m2', plot_m2: 'plot_m2', rooms: 'rooms', year_built: 'year_built', building_floors: 'building_floors',
  unit_floor: 'unit_floor', house_floors: 'house_floors', floors: 'house_floors', elevator: 'elevator', balcony: 'balcony',
  basement: 'basement', attic: 'attic', garage: 'garage', parking: 'parking', heating: 'heating', roof_type: 'roof_type',
  foundation: 'foundation', water_supply: 'water_supply', sewage: 'sewage', electricity: 'electricity', windows: 'windows',
  asking_price_eur: 'asking_price', energy_certificate: 'energy_certificate',
};

export function extractFromFields(sourceId: string, kind: IntakeSourceInput['kind'], fields: Record<string, unknown>): { claims: Claim[]; ignored: string[] } {
  const status = statusForSource(kind);
  const claims: Claim[] = [];
  const ignored: string[] = [];
  for (const [k, raw] of Object.entries(fields)) {
    const field = STRUCTURED[k];
    if (!field || raw === null || raw === undefined || raw === '' || (typeof raw !== 'string' && typeof raw !== 'number' && typeof raw !== 'boolean')) { ignored.push(k); continue; }
    let value: string | number | boolean = raw;
    if (field === 'property_type' && typeof raw === 'string') value = /apart|flat|stan/i.test(raw) ? 'apartment' : /house|kuć|дом/i.test(raw) ? 'house' : raw;
    if (field === 'asking_price') value = `${raw} EUR (asking)`;
    claims.push({ field, value, status, citations: [{ sourceId, quote: `${k}: ${String(raw)}` }] });
  }
  return { claims, ignored };
}

/** Extracts claims from all sources and records what was and was not processed. */
export function extractAll(sources: IntakeSourceInput[]): { records: IntakeSourceRecord[]; claims: Claim[] } {
  const records: IntakeSourceRecord[] = [];
  const claims: Claim[] = [];
  for (const s of sources) {
    const rec: IntakeSourceRecord = {
      id: s.id, kind: s.kind, label: s.label, lang: s.lang ?? null, reference: s.reference ?? null,
      original: s.text ?? s.fields ?? null, extraction: 'empty', extractedFields: [], notes: [],
    };
    if (s.kind === 'url' || s.kind === 'document') {
      rec.extraction = 'unsupported';
      rec.notes.push(s.kind === 'url' ? 'Fetching listing URLs is not supported yet; paste the listing text instead.' : 'Document reading (OCR) is not supported yet.');
      records.push(rec);
      continue;
    }
    let found: Claim[] = [];
    if (s.fields) {
      const r = extractFromFields(s.id, s.kind, s.fields);
      found = found.concat(r.claims);
      if (r.ignored.length) rec.notes.push(`Not used: ${r.ignored.join(', ')}`);
    }
    if (s.text) found = found.concat(extractFromText(s.id, s.kind, s.text));
    rec.extractedFields = [...new Set(found.map((c) => c.field))];
    rec.extraction = found.length ? (rec.notes.length ? 'partial' : 'extracted') : 'empty';
    records.push(rec);
    claims.push(...found);
  }
  return { records, claims };
}
