// K-024: the data a specialist needs for its calculations. The buyer enters it (or, in the prepared example only, uses the
// fictional example data). The specialist agent decides whether it is enough; nothing is calculated here.
export type SpecialistKey = 'moisture' | 'energy' | 'electrical';
type L4 = { ru: string; sr: string; en: string; he: string };
export interface FieldDef { key: string; type: 'number' | 'text' | 'select'; unit?: string; options?: string[]; label: L4 }
export type Values = Record<string, string | number>;

const PHASES = ['3P', 'L1', 'L2', 'L3'];
const ph = (ru: string, sr: string, en: string, he: string): L4 => ({ ru, sr, en, he });

export const FIELDS: Record<SpecialistKey, FieldDef[]> = {
  energy: [
    { key: 'area_m2', type: 'number', unit: 'm²', label: ph('Площадь чердачного перекрытия', 'Površina tavanske ploče', 'Attic ceiling area', 'שטח תקרת הגג') },
    { key: 'slab_mm', type: 'number', unit: 'mm', label: ph('Толщина плиты перекрытия', 'Debljina ploče', 'Slab thickness', 'עובי הלוח') },
    { key: 'slab_lambda', type: 'number', unit: 'W/(m·K)', label: ph('Теплопроводность плиты', 'Toplotna provodljivost ploče', 'Slab conductivity', 'מוליכות תרמית של הלוח') },
    { key: 'ins_mm', type: 'number', unit: 'mm', label: ph('Утепление сейчас (толщина)', 'Izolacija sada (debljina)', 'Insulation now (thickness)', 'בידוד כיום (עובי)') },
    { key: 'ins_lambda', type: 'number', unit: 'W/(m·K)', label: ph('Теплопроводность утеплителя', 'Toplotna provodljivost izolacije', 'Insulation conductivity', 'מוליכות תרמית של הבידוד') },
    { key: 't_in', type: 'number', unit: '°C', label: ph('Температура в доме', 'Temperatura u kući', 'Indoor temperature', 'טמפרטורה בבית') },
    { key: 't_out', type: 'number', unit: '°C', label: ph('Расчётная наружная температура', 'Proračunska spoljna temperatura', 'Design outdoor temperature', 'טמפרטורה חיצונית לחישוב') },
    { key: 'new_mm', type: 'number', unit: 'mm', label: ph('Утепление после (общая толщина)', 'Izolacija posle (ukupna debljina)', 'Insulation after (total thickness)', 'בידוד אחרי (עובי כולל)') },
    { key: 'gas_m3', type: 'number', unit: 'm³', label: ph('Расход газа за год (со слов продавца)', 'Potrošnja gasa godišnje (po reči prodavca)', 'Gas use per year (seller’s word)', 'צריכת גז בשנה (לפי המוכר)') },
    { key: 'notes', type: 'text', label: ph('Окна и прочее', 'Prozori i ostalo', 'Windows and other', 'חלונות ועוד') },
  ],
  moisture: [
    { key: 'air_t', type: 'number', unit: '°C', label: ph('Температура воздуха в подвале', 'Temperatura vazduha u podrumu', 'Basement air temperature', 'טמפרטורת האוויר במרתף') },
    { key: 'rh', type: 'number', unit: '%', label: ph('Относительная влажность', 'Relativna vlažnost', 'Relative humidity', 'לחות יחסית') },
    { key: 'wall_t', type: 'number', unit: '°C', label: ph('Температура поверхности стены', 'Temperatura površine zida', 'Wall surface temperature', 'טמפרטורת פני הקיר') },
    { key: 'notes', type: 'text', label: ph('Что говорит продавец', 'Šta kaže prodavac', 'What the seller says', 'מה המוכר אומר') },
  ],
  electrical: [
    { key: 'phases', type: 'select', options: ['1', '3'], label: ph('Число фаз', 'Broj faza', 'Number of phases', 'מספר פאזות') },
    { key: 'voltage', type: 'number', unit: 'V', label: ph('Линейное напряжение (400 для трёхфазной сети)', 'Linijski napon (400 za trofaznu mrežu)', 'Line voltage (400 for three-phase)', 'מתח קווי (400 לתלת-פאזי)') },
    { key: 'breaker_a', type: 'number', unit: 'A', label: ph('Вводной автомат на фазу', 'Glavni osigurač po fazi', 'Main breaker per phase', 'מפסק ראשי לכל פאזה') },
    { key: 'stove_kw', type: 'number', unit: 'kW', label: ph('Электроплита', 'Električni šporet', 'Electric cooker', 'כיריים חשמליות') },
    { key: 'stove_phase', type: 'select', options: PHASES, label: ph('Плита: фаза', 'Šporet: faza', 'Cooker: phase', 'כיריים: פאזה') },
    { key: 'boiler_kw', type: 'number', unit: 'kW', label: ph('Бойлер', 'Bojler', 'Water heater', 'דוד חשמלי') },
    { key: 'boiler_phase', type: 'select', options: PHASES, label: ph('Бойлер: фаза', 'Bojler: faza', 'Water heater: phase', 'דוד: פאזה') },
    { key: 'ac_count', type: 'number', label: ph('Кондиционеров, штук', 'Broj klima uređaja', 'Number of air conditioners', 'מספר מזגנים') },
    { key: 'ac_kw', type: 'number', unit: 'kW', label: ph('Мощность одного кондиционера', 'Snaga jedne klime', 'Power of one air conditioner', 'הספק מזגן אחד') },
    { key: 'ac_phase', type: 'select', options: PHASES, label: ph('Кондиционеры: фаза', 'Klime: faza', 'Air conditioners: phase', 'מזגנים: פאזה') },
    { key: 'washer_kw', type: 'number', unit: 'kW', label: ph('Стиральная машина', 'Veš mašina', 'Washing machine', 'מכונת כביסה') },
    { key: 'washer_phase', type: 'select', options: PHASES, label: ph('Стиральная машина: фаза', 'Veš mašina: faza', 'Washing machine: phase', 'מכונת כביסה: פאזה') },
    { key: 'other_kw', type: 'number', unit: 'kW', label: ph('Прочая нагрузка', 'Ostalo opterećenje', 'Other load', 'עומס אחר') },
    { key: 'other_phase', type: 'select', options: PHASES, label: ph('Прочее: фаза', 'Ostalo: faza', 'Other: phase', 'אחר: פאזה') },
    { key: 'notes', type: 'text', label: ph('Проводка, заземление, УЗО', 'Instalacija, uzemljenje, FID sklopka', 'Wiring, earthing, RCD', 'חיווט, הארקה, פחת') },
  ],
};

const notes = (ru: string, sr: string, en: string, he: string): L4 => ({ ru, sr, en, he });
/** Prepared FICTIONAL example data of the demo house (owner decision K-024 6.1-6.3). Offered only for the prepared example. */
export const EXAMPLE: Record<SpecialistKey, { values: Values; notes: L4 }> = {
  energy: {
    values: { area_m2: 80, slab_mm: 160, slab_lambda: 1.7, ins_mm: 50, ins_lambda: 0.04, t_in: 21, t_out: -5, new_mm: 200, gas_m3: 2400 },
    notes: notes('Утеплитель: минеральная вата. Окна: пластиковые внизу, старые деревянные наверху. Плита перекрытия: железобетон.',
      'Izolacija: mineralna vuna. Prozori: PVC u prizemlju, stari drveni na spratu. Ploča: armirani beton.',
      'Insulation: mineral wool. Windows: plastic downstairs, old wooden upstairs. Slab: reinforced concrete.',
      'בידוד: צמר מינרלי. חלונות: פלסטיק בקומה התחתונה, חלונות עץ ישנים למעלה. הלוח: בטון מזוין.'),
  },
  moisture: {
    values: { air_t: 16, rh: 80, wall_t: 10 },
    notes: notes('Продавец: сырость появляется после сильных дождей; наружную гидроизоляцию подвала давно не обновляли; принудительной вентиляции подвала нет.',
      'Prodavac: vlaga se javlja posle jakih kiša; spoljna hidroizolacija podruma dugo nije obnavljana; prinudne ventilacije podruma nema.',
      'Seller: damp appears after heavy rain; the outer basement waterproofing has not been renewed for a long time; there is no forced ventilation in the basement.',
      'המוכר: הרטיבות מופיעה אחרי גשמים חזקים; איטום המרתף מבחוץ לא חודש זמן רב; אין אוורור מאולץ במרתף.'),
  },
  electrical: {
    values: { phases: '3', voltage: 400, breaker_a: 25, stove_kw: 7, stove_phase: '3P', boiler_kw: 2, boiler_phase: 'L1', ac_count: 2, ac_kw: 1.2, ac_phase: 'L2', washer_kw: 2, washer_phase: 'L2', other_kw: 1.5, other_phase: 'L3' },
    notes: notes('Трёхфазное питание 230/400 В. Проводка заменена частично в 2008 году. Заземление и УЗО не подтверждены.',
      'Trofazno napajanje 230/400 V. Instalacija delimično zamenjena 2008. godine. Uzemljenje i FID sklopka nisu potvrđeni.',
      'Three-phase supply 230/400 V. Wiring partly replaced in 2008. Earthing and RCD are not confirmed.',
      'אספקה תלת-פאזית 230/400 וולט. החיווט הוחלף חלקית ב-2008. הארקה ופחת לא אושרו.'),
  },
};

export const SOURCE_LABEL = {
  example: { ru: 'вымышленные данные примера', sr: 'izmišljeni podaci primera', en: 'fictional example data', he: 'נתוני דוגמה בדויים' },
  buyer: { ru: 'введено покупателем', sr: 'uneo kupac', en: 'entered by the buyer', he: 'הוזן על ידי הקונה' },
} as const;

type Lang = 'ru' | 'sr' | 'en' | 'he';
const lg = (l: string): Lang => (l === 'sr' || l === 'en' || l === 'he' ? l : 'ru');

export function fieldsFor(key: SpecialistKey, lang: string): Array<{ key: string; type: string; unit?: string; options?: string[]; label: string }> {
  return FIELDS[key].map((f) => ({ key: f.key, type: f.type, ...(f.unit ? { unit: f.unit } : {}), ...(f.options ? { options: f.options } : {}), label: f.label[lg(lang)] }));
}

export function exampleValues(key: SpecialistKey, lang: string): Values {
  return { ...EXAMPLE[key].values, notes: EXAMPLE[key].notes[lg(lang)] };
}

/** Validate what the buyer typed: only known keys, finite numbers in a sane range, short text. Empty values are dropped. */
export function normalizeValues(key: SpecialistKey, raw: unknown): Values {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new Error('values must be an object');
  const out: Values = {};
  for (const f of FIELDS[key]) {
    const v = (raw as Record<string, unknown>)[f.key];
    if (v === undefined || v === null || String(v).trim() === '') continue;
    if (f.type === 'number') { const n = Number(String(v).replace(',', '.')); if (!Number.isFinite(n) || Math.abs(n) > 1e6) throw new Error(`${f.key} must be a number`); out[f.key] = n; }
    else if (f.type === 'select') { if (!f.options!.includes(String(v))) throw new Error(`${f.key} is not an allowed value`); out[f.key] = String(v); }
    else out[f.key] = String(v).replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 600);
  }
  if (!Object.keys(out).length) throw new Error('no values');
  return out;
}

/** Labelled list for the agent's brief: label, value, unit and where the value comes from. */
export function describeInputs(key: SpecialistKey, values: Values, lang: string, source: 'example' | 'buyer'): Array<{ label: string; value: string | number; unit?: string; source: string }> {
  const L = lg(lang);
  return FIELDS[key].filter((f) => values[f.key] !== undefined).map((f) => ({ label: f.label[L], value: values[f.key], ...(f.unit ? { unit: f.unit } : {}), source: SOURCE_LABEL[source][L] }));
}
