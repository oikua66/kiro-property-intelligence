import { generateAdaptiveChecklist } from '../inspection-case/checklist-rules';
import type { PropertyProfile } from '../inspection-case/types';
import type {
  AIFindings, Citation, FieldName, FieldValue, FocusArea, FreeOverview, IntakeSourceRecord, OverviewStatement, PropertyUnderstanding,
} from './types';

const LABEL: Record<FieldName, string> = {
  property_type: 'Property type', subtype: 'Subtype', country: 'Country', city: 'City', area_m2: 'Living area', plot_m2: 'Plot area',
  rooms: 'Rooms', year_built: 'Year built', building_floors: 'Floors in the building', unit_floor: 'Floor of the unit',
  house_floors: 'Storeys', elevator: 'Elevator', balcony: 'Balcony / loggia', basement: 'Basement', attic: 'Attic', garage: 'Garage',
  parking: 'Parking', heating: 'Heating', roof_type: 'Roof', roof_renovated: 'Roof renovation', foundation: 'Foundation',
  water_supply: 'Water supply', sewage: 'Sewage', electricity: 'Electricity', windows: 'Windows', facade: 'Facade',
  renovation: 'Renovation', leaks_claim: 'Leaks / damp', asking_price: 'Asking price', energy_certificate: 'Energy certificate',
  permits: 'Permits / registration', building_management: 'Building management',
};

const QUESTION: Partial<Record<FieldName, string>> = {
  area_m2: 'What is the registered living area?', plot_m2: 'What is the registered plot area and where are the boundaries?',
  rooms: 'How many rooms are there?', year_built: 'When was the building built?', unit_floor: 'Which floor is the unit on?',
  building_floors: 'How many floors does the building have?', house_floors: 'How many storeys does the house have?',
  elevator: 'Is there a working elevator?', heating: 'What heats the property, and are there service papers?',
  balcony: 'Is there a balcony or loggia?', windows: 'What windows are installed and when?',
  building_management: 'Who manages the building and is there a repair fund?', energy_certificate: 'Is there an energy certificate?',
  permits: 'Is the property registered, with a use permit for all built parts?', roof_type: 'What is the roof made of and when was it last repaired?',
  foundation: 'What foundation does the house have?', water_supply: 'Where does the water come from?', sewage: 'Where does the waste water go?',
  electricity: 'When was the wiring last renewed?', property_type: 'Is this an apartment or a house?',
};

const fmt = (f: FieldName, v: unknown): string => {
  if (typeof v === 'boolean') return v ? 'yes' : 'no';
  if (f === 'area_m2' || f === 'plot_m2') return `${v} m²`;
  return String(v);
};
// A contested field resolved by a confirmed record cites only that record; the losing claims stay in contradictions.
const cite = (fv: FieldValue): Citation[] => (fv.contested && fv.status === 'confirmed' ? fv.claims.filter((c) => c.status === 'confirmed') : fv.claims).flatMap((c) => c.citations);
const has = (u: PropertyUnderstanding, f: FieldName) => !!u.fields[f] && u.fields[f]!.status !== 'unknown';
const val = (u: PropertyUnderstanding, f: FieldName) => (has(u, f) ? u.fields[f]!.value : null);

/** Focus areas come from THIS property's facts. Each one names the facts it rests on and the checklist codes that cover it. */
function focusAreas(u: PropertyUnderstanding, codes: Set<string>): FocusArea[] {
  const out: FocusArea[] = [];
  const add = (f: FocusArea) => out.push({ ...f, checklistCodes: f.checklistCodes.filter((c) => codes.has(c)) });
  const year = val(u, 'year_built');
  for (const c of u.contradictions) {
    add({ area: `resolve_${c.field}`, title: `Resolve conflicting ${LABEL[c.field].toLowerCase()}`, why: `Sources give different values (${c.claims.map((x) => fmt(c.field, x.value)).join(' vs ')}).`, basis: [c.field], status: 'unknown', checklistCodes: c.field === 'area_m2' || c.field === 'rooms' ? ['docs-area', 'rooms-walk'] : c.field === 'roof_renovated' ? ['roof-cover', 'attic'] : c.field === 'year_built' ? ['docs-year'] : [] });
  }
  if (u.propertyType === 'apartment') {
    const uf = val(u, 'unit_floor'), bf = val(u, 'building_floors');
    if (typeof uf === 'number' && typeof bf === 'number' && uf === bf) add({ area: 'roof_above_unit', title: 'Ceiling under the building roof', why: 'The unit is reported on the top floor, so roof leaks would show here first.', basis: ['unit_floor', 'building_floors'], status: 'inferred', checklistCodes: ['apt-top-floor', 'interior-moisture'] });
    if (typeof uf === 'number' && uf <= 1) add({ area: 'low_floor_damp', title: 'Damp near the floor', why: 'The unit is reported on a low floor, close to the basement.', basis: ['unit_floor'], status: 'inferred', checklistCodes: ['apt-low-floor', 'interior-moisture'] });
    if (has(u, 'leaks_claim')) add({ area: 'leak_claim_check', title: 'Check the "no leaks" claim', why: 'The listing says there are no leaks. This is a claim, not an observation.', basis: ['leaks_claim'], status: 'reported', checklistCodes: ['interior-moisture', 'apt-top-floor'] });
    add({ area: 'shared_building', title: 'Shared building parts', why: 'An apartment depends on common parts: entrance, risers, roof and management.', basis: ['property_type'], status: 'inferred', checklistCodes: ['apt-common', 'apt-building-services'] });
    if (val(u, 'elevator') === false) add({ area: 'no_elevator', title: 'Access without an elevator', why: 'No elevator is reported for this building.', basis: ['elevator'], status: 'reported', checklistCodes: ['apt-common'] });
    if (val(u, 'heating') === 'district heating') add({ area: 'district_heating', title: 'District heating in the unit', why: 'District heating is reported: radiators and shared pipes matter, there is no own boiler.', basis: ['heating'], status: 'reported', checklistCodes: ['heat-distribution', 'heat-source'] });
  }
  if (u.propertyType === 'house') {
    add({ area: 'roof_and_drainage', title: 'Roof and rain drainage', why: has(u, 'roof_type') ? `The house has its own roof (${val(u, 'roof_type')} reported).` : 'The house has its own roof; its type is not stated.', basis: ['roof_type'], status: has(u, 'roof_type') ? 'reported' : 'unknown', checklistCodes: ['roof-cover', 'roof-drain', 'attic', 'site-drainage'] });
    if (val(u, 'sewage') === 'septic tank') add({ area: 'septic', title: 'Septic tank', why: 'An own septic tank is reported instead of a public sewer.', basis: ['sewage'], status: 'reported', checklistCodes: ['sewage-septic', 'sewage-type'] });
    if (val(u, 'water_supply') === 'private well') add({ area: 'well_water', title: 'Own well water', why: 'An own well is reported; water quality is unknown without a test.', basis: ['water_supply'], status: 'reported', checklistCodes: ['water-well', 'water-supply'] });
    if (val(u, 'basement') === true) add({ area: 'basement_moisture', title: 'Basement moisture', why: 'A basement is reported.', basis: ['basement'], status: 'reported', checklistCodes: ['house-basement', 'found-damp'] });
    if (!has(u, 'foundation')) add({ area: 'foundation_unknown', title: 'Foundation and plinth', why: 'The foundation is not described in any source.', basis: ['foundation'], status: 'unknown', checklistCodes: ['found-cracks', 'found-damp'] });
    if (val(u, 'heating') === 'gas boiler' || val(u, 'heating') === 'solid fuel') add({ area: 'combustion_heating', title: 'Boiler and flue', why: `${val(u, 'heating')} heating is reported.`, basis: ['heating'], status: 'reported', checklistCodes: ['heat-source', 'heat-flue'] });
  }
  if (typeof year === 'number' && year < 1990) add({ area: 'older_services', title: 'Age of pipes and wiring', why: `The building is reported as built in ${year}; ask what was renewed since.`, basis: ['year_built'], status: 'inferred', checklistCodes: ['elec-panel', 'water-leaks', 'docs-year'] });
  return out;
}

/** Profile for the existing Inspection Case and checklist, built only from known values (never guessed). */
export function profileFromUnderstanding(u: PropertyUnderstanding): PropertyProfile | null {
  if (u.propertyType === 'unknown') return null;
  // Sources that disagree on the area (e.g. two listings: 68 vs 66 m²) must not block the research: the checklist
  // only needs a working size. The first claim is used for the checklist; the conflict stays in `contradictions`
  // (shown as unknown, kept as a property conflict) and nothing is presented as confirmed.
  const contested = u.contradictions.find((c) => c.field === 'area_m2')?.claims.find((c) => typeof c.value === 'number')?.value;
  const area = val(u, 'area_m2') ?? contested;
  if (typeof area !== 'number') return null;
  const s = (f: FieldName) => { const v = val(u, f); return typeof v === 'string' ? v : undefined; };
  const n = (f: FieldName) => { const v = val(u, f); return typeof v === 'number' ? v : undefined; };
  const b = (f: FieldName) => { const v = val(u, f); return typeof v === 'boolean' ? v : undefined; };
  const p: PropertyProfile = {
    country: s('country') ?? 'Serbia',
    city: s('city'),
    type: u.propertyType,
    floors: u.propertyType === 'house' ? n('house_floors') ?? 1 : 1, // apartment: one level unless stated otherwise
    area_m2: area,
    plot_m2: n('plot_m2'), rooms: n('rooms'), year_built_claimed: n('year_built'),
    heating: s('heating'), roof_type: s('roof_type'), foundation_type: s('foundation'), water_supply: s('water_supply'),
    sewage: s('sewage'), electricity: s('electricity'),
    subtype: u.subtype ?? undefined, building_floors: n('building_floors'), unit_floor: n('unit_floor'),
    has_elevator: b('elevator'), has_balcony: b('balcony'), has_basement: b('basement'), has_attic: b('attic'),
  };
  return Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined)) as unknown as PropertyProfile;
}

export function buildOverview(
  u: PropertyUnderstanding, records: IntakeSourceRecord[], generator: FreeOverview['generator'], now = new Date(), findings?: AIFindings,
): FreeOverview {
  const profile = profileFromUnderstanding(u);
  const codes = new Set(profile ? generateAdaptiveChecklist(profile).map((i) => i.code) : []);
  const typeWord = u.propertyType === 'apartment' ? 'Apartment' : u.propertyType === 'house' ? 'House' : 'Property of unknown type';
  const city = val(u, 'city'), country = val(u, 'country');
  const location = [city, country].filter(Boolean).join(', ') || null;
  const area = val(u, 'area_m2');
  const title = `${typeWord}${typeof area === 'number' ? `, ${area} m²` : ''}${location ? `, ${location}` : ''}`;

  const characteristics: OverviewStatement[] = [];
  const uncertain: OverviewStatement[] = [];
  for (const fv of Object.values(u.fields)) {
    if (!fv || fv.status === 'unknown' || fv.contested && fv.status !== 'confirmed') continue;
    if (fv.field === 'property_type' || fv.field === 'country' || fv.field === 'city') continue;
    const st: OverviewStatement = { text: `${LABEL[fv.field]}: ${fmt(fv.field, fv.value)}`, status: fv.status, citations: cite(fv) };
    if (fv.status === 'reported') { st.text += ' (stated by the listing or seller, not verified)'; uncertain.push(st); }
    else characteristics.push(st);
  }
  for (const c of u.buildingContext) characteristics.push({ text: `${c.text} (inferred)`, status: 'inferred', citations: c.basis.flatMap((f) => (u.fields[f] ? cite(u.fields[f]!) : [])) });

  const contradictions = u.contradictions.map((c) => ({
    field: c.field,
    text: `${LABEL[c.field]}: ${c.claims.map((x) => `${fmt(c.field, x.value)} (${x.citations.map((y) => y.sourceId).join(', ')})`).join(' vs ')}`,
    claims: c.claims.flatMap((x) => x.citations.map((y) => ({ value: x.value, sourceId: y.sourceId, quote: y.quote }))),
  }));
  const missing = u.missing.map((f) => ({ field: f, question: QUESTION[f] ?? `Ask about: ${LABEL[f]}` }));
  const fa = focusAreas(u, codes);

  const next: string[] = [];
  if (contradictions.length) next.push(`Clear up ${contradictions.length} conflicting fact${contradictions.length > 1 ? 's' : ''} with documents before the visit.`);
  if (missing.length) next.push(`Ask the seller ${Math.min(missing.length, 5)} key questions: ${missing.slice(0, 5).map((m) => LABEL[m.field].toLowerCase()).join(', ')}.`);
  if (uncertain.length) next.push('Treat listing statements as claims; check them on site or in documents.');
  const onSite = fa.filter((f) => !f.area.startsWith('resolve_'));
  if (onSite.length) next.push(`On site, start with: ${onSite.slice(0, 3).map((f) => f.title.toLowerCase()).join('; ')}.`);
  next.push('Order an independent check by a qualified specialist before deciding.');

  return {
    schemaVersion: findings ? 'overview-v0.2' : 'overview-v0.1',
    ...(findings ? { ai: findings } : {}),
    generatedAt: now.toISOString(),
    generator,
    identity: { title, propertyType: u.propertyType, subtype: u.subtype, location, status: u.fields.property_type?.status ?? 'unknown', citations: u.typeBasis },
    characteristics, uncertain, contradictions, missing, focusAreas: fa, nextActions: next,
    sources: records,
    unsupportedInputs: records.filter((r) => r.extraction === 'unsupported').map((r) => ({ sourceId: r.id, kind: r.kind, reason: r.notes[0] ?? 'not supported' })),
    disclaimer: 'Preliminary summary of the supplied information. Not an inspection, valuation, engineering or legal opinion. Listing and seller statements are unverified claims.',
  };
}
