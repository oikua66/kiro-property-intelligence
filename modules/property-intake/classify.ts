import type { Citation, Claim, Contradiction, FieldName, FieldValue, PropertyUnderstanding } from './types';


const RANK = { confirmed: 3, reported: 2, inferred: 1 } as const;

/** Values that mean the same thing are not a contradiction (e.g. 160 and 160.0, 'gas boiler' twice). */
function sameValue(a: Claim['value'], b: Claim['value']): boolean {
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 0.5;
  return String(a).toLowerCase() === String(b).toLowerCase();
}

/**
 * Merges claims per field.
 * - Agreeing claims are merged and keep every citation.
 * - Different values form a contradiction. A confirmed record outranks reported claims, but the conflict is kept.
 * - Without a confirmed value a contradiction leaves the field 'unknown'.
 */
export function mergeClaims(claims: Claim[]): { fields: Partial<Record<FieldName, FieldValue>>; contradictions: Contradiction[] } {
  const byField = new Map<FieldName, Claim[]>();
  for (const c of claims) byField.set(c.field, [...(byField.get(c.field) ?? []), c]);
  const fields: Partial<Record<FieldName, FieldValue>> = {};
  const contradictions: Contradiction[] = [];
  for (const [field, list] of byField) {
    // group equal values
    const groups: Claim[] = [];
    for (const c of list) {
      const g = groups.find((x) => sameValue(x.value, c.value));
      if (g) {
        g.citations = [...g.citations, ...c.citations];
        if (RANK[c.status] > RANK[g.status]) g.status = c.status;
      } else groups.push({ ...c, citations: [...c.citations] });
    }
    if (groups.length === 1) {
      fields[field] = { field, status: groups[0].status, value: groups[0].value, claims: groups, contested: false };
      continue;
    }
    // a boolean 'true' from a generic keyword vs a specific value is not a conflict (e.g. roof_renovated true vs 2015)
    if (groups.length === 2 && groups.some((g) => g.value === true) && groups.some((g) => typeof g.value === 'number')) {
      const specific = groups.find((g) => typeof g.value === 'number')!;
      const merged = { ...specific, citations: groups.flatMap((g) => g.citations) };
      fields[field] = { field, status: merged.status, value: merged.value, claims: [merged], contested: false };
      continue;
    }
    contradictions.push({ field, claims: groups, note: `Sources disagree about ${field.replace(/_/g, ' ')}.` });
    const confirmed = groups.filter((g) => g.status === 'confirmed');
    if (confirmed.length === 1) fields[field] = { field, status: 'confirmed', value: confirmed[0].value, claims: groups, contested: true };
    else fields[field] = { field, status: 'unknown', value: null, claims: groups, contested: true };
  }
  return { fields, contradictions };
}

const NEEDED: Record<'apartment' | 'house' | 'unknown', FieldName[]> = {
  apartment: ['area_m2', 'rooms', 'year_built', 'unit_floor', 'building_floors', 'elevator', 'heating', 'balcony', 'windows', 'building_management', 'energy_certificate', 'permits'],
  house: ['area_m2', 'plot_m2', 'year_built', 'house_floors', 'roof_type', 'foundation', 'heating', 'water_supply', 'sewage', 'electricity', 'energy_certificate', 'permits'],
  unknown: ['property_type', 'area_m2', 'year_built', 'heating'],
};

/** PropertyTypeClassifier: type, subtype, missing facts, building context and claims that need confirmation. */
export function understand(claims: Claim[], now = new Date()): PropertyUnderstanding {
  const { fields, contradictions } = mergeClaims(claims);
  const t = fields.property_type;
  let propertyType: PropertyUnderstanding['propertyType'] = 'unknown';
  let typeBasis: Citation[] = [];
  if (t && t.value && !t.contested && (t.value === 'apartment' || t.value === 'house')) {
    propertyType = t.value;
    typeBasis = t.claims.flatMap((c) => c.citations);
  } else if (!t) {
    // Only a strong, specific signal infers the type; otherwise it stays unknown.
    const unitFloor = fields.unit_floor && fields.building_floors;
    const plot = fields.plot_m2 && fields.sewage;
    if (unitFloor && !plot) {
      propertyType = 'apartment';
      typeBasis = [...fields.unit_floor!.claims, ...fields.building_floors!.claims].flatMap((c) => c.citations);
      fields.property_type = { field: 'property_type', status: 'inferred', value: 'apartment', claims: [], contested: false };
    } else if (plot && !unitFloor) {
      propertyType = 'house';
      typeBasis = [...fields.plot_m2!.claims, ...fields.sewage!.claims].flatMap((c) => c.citations);
      fields.property_type = { field: 'property_type', status: 'inferred', value: 'house', claims: [], contested: false };
    }
  }
  const subtype = fields.subtype && !fields.subtype.contested ? String(fields.subtype.value) : null;

  // Derived statements only. Each is 'inferred' and names the fields it rests on; plain claims are not repeated here.
  const ctx: PropertyUnderstanding['buildingContext'] = [];
  const v = (f: FieldName) => (fields[f] && fields[f]!.status !== 'unknown' ? fields[f]!.value : null);
  const year = v('year_built');
  if (typeof year === 'number') ctx.push({ text: `About ${now.getUTCFullYear() - year} years old, if the reported year ${year} is right.`, status: 'inferred', basis: ['year_built'] });
  if (propertyType === 'apartment') {
    const uf = v('unit_floor'), bf = v('building_floors');
    if (typeof uf === 'number' && typeof bf === 'number' && uf === bf) ctx.push({ text: 'Top-floor unit: the building roof is directly above it.', status: 'inferred', basis: ['unit_floor', 'building_floors'] });
    if (typeof uf === 'number' && uf <= 1) ctx.push({ text: 'Low-floor unit: closer to the basement and ground moisture.', status: 'inferred', basis: ['unit_floor'] });
  }
  if (propertyType === 'house') {
    if (v('sewage') === 'septic tank') ctx.push({ text: 'Not connected to a public sewer.', status: 'inferred', basis: ['sewage'] });
    if (v('water_supply') === 'private well') ctx.push({ text: 'No public water supply.', status: 'inferred', basis: ['water_supply'] });
  }

  const missing = NEEDED[propertyType].filter((f) => !fields[f] || fields[f]!.status === 'unknown');
  const claimsToConfirm = Object.values(fields)
    .filter((f): f is FieldValue => !!f && f.status === 'reported' && f.field !== 'property_type' && f.field !== 'country' && f.field !== 'city')
    .flatMap((f) => f.claims.filter((c) => c.status === 'reported'));
  return { propertyType, subtype, typeBasis, fields, missing, contradictions, claimsToConfirm, buildingContext: ctx };
}
