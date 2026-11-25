// Deterministic engineering calculations for Your Little Engineer (K-022). Pure functions: formula, units, assumptions,
// inputs and result are returned together. Preliminary estimates on given inputs — never a measurement or a certificate.

const r3 = (x) => Math.round(x * 1000) / 1000;
const r1 = (x) => Math.round(x * 10) / 10;
const need = (cond, msg) => { if (!cond) throw new Error(msg); };

/** Surface resistances (EN ISO 6946), m²K/W, by heat flow direction. */
export const SURFACE_R = { horizontal: { rsi: 0.13, rse: 0.04 }, up: { rsi: 0.10, rse: 0.04 }, down: { rsi: 0.17, rse: 0.04 } };

/**
 * Thermal resistance and U-value of a layered element (EN ISO 6946 simplified: homogeneous layers, no thermal bridges).
 * layers: [{ name, thickness_m, lambda_W_mK }], flow: 'horizontal' (walls) | 'up' (roof/ceiling) | 'down' (floor).
 */
export function uValue({ layers, flow = 'horizontal' }) {
  need(Array.isArray(layers) && layers.length > 0, 'layers: at least one layer');
  const s = SURFACE_R[flow]; need(!!s, 'flow must be horizontal, up or down');
  const rows = layers.map((l, i) => {
    need(Number(l.thickness_m) > 0 && Number(l.thickness_m) < 3, `layer ${i + 1}: thickness_m in metres (0–3)`);
    need(Number(l.lambda_W_mK) > 0 && Number(l.lambda_W_mK) < 400, `layer ${i + 1}: lambda_W_mK > 0`);
    return { name: String(l.name ?? `layer ${i + 1}`), thickness_m: Number(l.thickness_m), lambda_W_mK: Number(l.lambda_W_mK), R_m2K_W: r3(Number(l.thickness_m) / Number(l.lambda_W_mK)) };
  });
  const Rt = s.rsi + s.rse + rows.reduce((a, r) => a + r.thickness_m / r.lambda_W_mK, 0);
  return {
    formula: 'R = d/λ per layer; R_T = R_si + ΣR + R_se; U = 1/R_T', units: { R: 'm²·K/W', U: 'W/(m²·K)' },
    assumptions: [`R_si = ${s.rsi}, R_se = ${s.rse} (EN ISO 6946, heat flow ${flow})`, 'homogeneous layers, no thermal bridges, no air gaps or fixings'],
    inputs: { layers: rows, flow }, result: { R_total_m2K_W: r3(Rt), U_W_m2K: r3(1 / Rt) },
  };
}

/** Transmission heat loss through one element: Φ = U · A · ΔT (W), and seasonal energy with degree-days (kWh). */
export function heatLoss({ U_W_m2K, area_m2, t_inside_C = 20, t_outside_C = -12, degree_days_Kd }) {
  need(Number(U_W_m2K) > 0, 'U_W_m2K > 0'); need(Number(area_m2) > 0, 'area_m2 > 0');
  const dT = Number(t_inside_C) - Number(t_outside_C); need(dT > 0, 'inside must be warmer than outside');
  const W = Number(U_W_m2K) * Number(area_m2) * dT;
  const res = { design_loss_W: r1(W), W_per_K: r3(Number(U_W_m2K) * Number(area_m2)) };
  if (degree_days_Kd !== undefined) { need(Number(degree_days_Kd) > 0, 'degree_days_Kd > 0'); res.season_kWh = r1(Number(U_W_m2K) * Number(area_m2) * Number(degree_days_Kd) * 24 / 1000); }
  return {
    formula: 'Φ = U·A·(θi − θe); Q_season = U·A·HDD·24/1000', units: { Φ: 'W', Q: 'kWh', HDD: 'K·day' },
    assumptions: ['steady state; design temperatures as given', 'no solar or internal gains, no thermal bridges'],
    inputs: { U_W_m2K: Number(U_W_m2K), area_m2: Number(area_m2), t_inside_C: Number(t_inside_C), t_outside_C: Number(t_outside_C), ...(degree_days_Kd !== undefined ? { degree_days_Kd: Number(degree_days_Kd) } : {}) },
    result: res,
  };
}

/** Ventilation heat loss: Φ = 0.34 · n · V · ΔT (W), air ρ·c ≈ 0.34 Wh/(m³K). */
export function ventilationLoss({ volume_m3, air_changes_per_h, t_inside_C = 20, t_outside_C = -12 }) {
  need(Number(volume_m3) > 0, 'volume_m3 > 0'); need(Number(air_changes_per_h) >= 0, 'air_changes_per_h >= 0');
  const dT = Number(t_inside_C) - Number(t_outside_C); need(dT > 0, 'inside must be warmer than outside');
  return {
    formula: 'Φ_V = 0.34 · n · V · (θi − θe)', units: { Φ: 'W', n: '1/h', V: 'm³' }, assumptions: ['ρ·c of air 0.34 Wh/(m³·K)', 'no heat recovery'],
    inputs: { volume_m3: Number(volume_m3), air_changes_per_h: Number(air_changes_per_h), t_inside_C: Number(t_inside_C), t_outside_C: Number(t_outside_C) },
    result: { ventilation_loss_W: r1(0.34 * Number(air_changes_per_h) * Number(volume_m3) * dT) },
  };
}

/** Dew point (Magnus formula, b = 17.62, c = 243.12 °C; valid about −45…60 °C). */
export function dewPoint({ t_air_C, rh_percent }) {
  const T = Number(t_air_C), RH = Number(rh_percent);
  need(T > -45 && T < 60, 't_air_C between −45 and 60'); need(RH > 0 && RH <= 100, 'rh_percent in (0, 100]');
  const g = Math.log(RH / 100) + (17.62 * T) / (243.12 + T);
  return {
    formula: 'γ = ln(RH/100) + bT/(c+T); T_d = cγ/(b−γ), b = 17.62, c = 243.12 °C', units: { T: '°C', RH: '%' },
    assumptions: ['Magnus approximation over water'], inputs: { t_air_C: T, rh_percent: RH }, result: { dew_point_C: r1((243.12 * g) / (17.62 - g)) },
  };
}

/** Inner surface temperature of an element and condensation risk: θsi = θi − U·Rsi·(θi − θe); risk when θsi ≤ dew point. */
export function surfaceCondensation({ U_W_m2K, t_inside_C = 20, t_outside_C = -12, rh_percent = 55, rsi = 0.25 }) {
  need(Number(U_W_m2K) > 0, 'U_W_m2K > 0');
  const Ti = Number(t_inside_C), Te = Number(t_outside_C);
  const tsi = Ti - Number(U_W_m2K) * Number(rsi) * (Ti - Te);
  const dp = dewPoint({ t_air_C: Ti, rh_percent }).result.dew_point_C;
  const fRsi = (tsi - Te) / (Ti - Te);
  return {
    formula: 'θsi = θi − U·Rsi·(θi − θe); f_Rsi = (θsi − θe)/(θi − θe); risk if θsi ≤ T_d', units: { θ: '°C' },
    assumptions: [`Rsi = ${rsi} m²K/W (EN ISO 13788 for condensation/mould checks)`, 'plain wall away from corners and thermal bridges'],
    inputs: { U_W_m2K: Number(U_W_m2K), t_inside_C: Ti, t_outside_C: Te, rh_percent: Number(rh_percent), rsi: Number(rsi) },
    result: { inner_surface_C: r1(tsi), dew_point_C: dp, f_Rsi: r3(fRsi), condensation_risk: tsi <= dp, mould_risk_fRsi_below_0_7: fRsi < 0.7 },
  };
}

/**
 * Electrical load check: connected power, estimated simultaneous demand (diversity factor) and current per phase
 * against the main breaker. I = P / (U·cosφ) single phase; I = P / (√3·U_LL·cosφ) three phase (balanced).
 */
export function electricalLoad({ loads, phases = 1, voltage_V, main_breaker_A, diversity = 0.6, cos_phi = 0.95 }) {
  need(Array.isArray(loads) && loads.length > 0, 'loads: at least one appliance');
  need(phases === 1 || phases === 3, 'phases is 1 or 3');
  const U = Number(voltage_V ?? (phases === 3 ? 400 : 230));
  const PH = ['L1', 'L2', 'L3', '3P'];
  const rows = loads.map((l, i) => {
    need(Number(l.power_W) > 0, `load ${i + 1}: power_W > 0`);
    if (l.phase !== undefined) need(PH.includes(l.phase), `load ${i + 1}: phase is L1, L2, L3 or 3P`);
    return { name: String(l.name ?? `load ${i + 1}`), power_W: Number(l.power_W), count: Number(l.count ?? 1), ...(l.phase !== undefined ? { phase: l.phase } : {}) };
  });
  const connected = rows.reduce((a, r) => a + r.power_W * r.count, 0);
  const demand = connected * Number(diversity);
  const I = phases === 3 ? demand / (Math.sqrt(3) * U * Number(cos_phi)) : demand / (U * Number(cos_phi));
  const res = { connected_W: Math.round(connected), demand_W: Math.round(demand), current_A: r1(I) };
  if (main_breaker_A !== undefined) {
    const cap = phases === 3 ? Math.sqrt(3) * U * Number(main_breaker_A) * Number(cos_phi) : U * Number(main_breaker_A) * Number(cos_phi);
    Object.assign(res, { main_breaker_A: Number(main_breaker_A), available_W: Math.round(cap), utilisation_percent: r1((demand / cap) * 100), over_limit: demand > cap });
  }
  // Per-phase view when the appliances are assigned to phases (three-phase appliances '3P' split equally).
  // Phase voltage = U_LL/√3; all appliances switched on together (worst case, diversity 1) and with the diversity factor.
  if (phases === 3 && rows.length && rows.every((r) => r.phase !== undefined)) {
    const Uph = U / Math.sqrt(3), per = { L1: 0, L2: 0, L3: 0 };
    for (const r of rows) { const w = r.power_W * r.count; if (r.phase === '3P') for (const k of Object.keys(per)) per[k] += w / 3; else per[r.phase] += w; }
    const cur = (w, k) => r1((w * k) / (Uph * Number(cos_phi)));
    res.per_phase = Object.fromEntries(Object.keys(per).map((k) => [k, {
      connected_W: Math.round(per[k]), current_all_on_A: cur(per[k], 1), current_with_diversity_A: cur(per[k], Number(diversity)),
      ...(main_breaker_A !== undefined ? { over_breaker_all_on: cur(per[k], 1) > Number(main_breaker_A), over_breaker_with_diversity: cur(per[k], Number(diversity)) > Number(main_breaker_A) } : {}),
    }]));
    res.busiest_phase = Object.keys(per).sort((x, y) => per[y] - per[x])[0];
  }
  return {
    formula: phases === 3 ? 'P_d = k·ΣP; I = P_d/(√3·U_LL·cosφ)' : 'P_d = k·ΣP; I = P_d/(U·cosφ)', units: { P: 'W', I: 'A', U: 'V' },
    assumptions: [`diversity factor k = ${diversity}`, `cos φ = ${cos_phi}`, phases === 3 ? 'balanced phases' : 'single phase', 'estimate only, not a measurement of the installation', ...(phases === 3 ? ['per-phase view: phase voltage U_LL/√3, three-phase appliances split equally; only when every load has a phase'] : [])],
    inputs: { loads: rows, phases, voltage_V: U, ...(main_breaker_A !== undefined ? { main_breaker_A: Number(main_breaker_A) } : {}) }, result: res,
  };
}

export const TOOLS = {
  u_value: { fn: uValue, description: 'U-value and thermal resistance of a layered wall, roof or floor (EN ISO 6946 simplified).',
    schema: { type: 'object', required: ['layers'], properties: { layers: { type: 'array', items: { type: 'object', required: ['thickness_m', 'lambda_W_mK'], properties: { name: { type: 'string' }, thickness_m: { type: 'number' }, lambda_W_mK: { type: 'number' } } } }, flow: { type: 'string', enum: ['horizontal', 'up', 'down'] } } } },
  heat_loss: { fn: heatLoss, description: 'Transmission heat loss Φ = U·A·ΔT and optional seasonal energy from heating degree-days.',
    schema: { type: 'object', required: ['U_W_m2K', 'area_m2'], properties: { U_W_m2K: { type: 'number' }, area_m2: { type: 'number' }, t_inside_C: { type: 'number' }, t_outside_C: { type: 'number' }, degree_days_Kd: { type: 'number' } } } },
  ventilation_loss: { fn: ventilationLoss, description: 'Ventilation heat loss 0.34·n·V·ΔT.',
    schema: { type: 'object', required: ['volume_m3', 'air_changes_per_h'], properties: { volume_m3: { type: 'number' }, air_changes_per_h: { type: 'number' }, t_inside_C: { type: 'number' }, t_outside_C: { type: 'number' } } } },
  dew_point: { fn: dewPoint, description: 'Dew point from air temperature and relative humidity (Magnus).',
    schema: { type: 'object', required: ['t_air_C', 'rh_percent'], properties: { t_air_C: { type: 'number' }, rh_percent: { type: 'number' } } } },
  surface_condensation: { fn: surfaceCondensation, description: 'Inner surface temperature, f_Rsi and condensation/mould risk of an element.',
    schema: { type: 'object', required: ['U_W_m2K'], properties: { U_W_m2K: { type: 'number' }, t_inside_C: { type: 'number' }, t_outside_C: { type: 'number' }, rh_percent: { type: 'number' }, rsi: { type: 'number' } } } },
  electrical_load: { fn: electricalLoad, description: 'Connected power, simultaneous demand and current per phase vs. the main breaker.',
    schema: { type: 'object', required: ['loads'], properties: { loads: { type: 'array', items: { type: 'object', required: ['power_W'], properties: { name: { type: 'string' }, power_W: { type: 'number' }, count: { type: 'number' }, phase: { type: 'string', enum: ['L1', 'L2', 'L3', '3P'] } } } }, phases: { type: 'number', enum: [1, 3] }, voltage_V: { type: 'number' }, main_breaker_A: { type: 'number' }, diversity: { type: 'number' }, cos_phi: { type: 'number' } } } },
};
