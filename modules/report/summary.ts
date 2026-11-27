// K-024: the main report (2-3 pages): «Preliminary assessment of the property» or, after a visit, the inspection report.
// One document model, rendered to HTML and PDF, so both carry the same results in the chosen language. Internal analytics
// (full checklist, evidence structure, model names) are not exported here.
import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { escapeHtml as esc } from '../renderer/html';
import { stripControls, visualRunsRtl } from './bidi';
import { latestDraft } from './ai-draft';
import { artDataUri, drawArt } from './art';
import { professionalNames } from '../specialists/names';
import type { CaseAggregate } from '../inspection-case/types';
import type { SellerQuestionView } from '../inspection-case/questions/types';
import { deriveQuestionState, type QItemLite } from '../inspection-case/question-state';
import { ELEMENTS } from '../inspection-case/checklist-rules';
import { latestFreeReview } from '../inspection-case/free-review';
import type { EngineerTalk, FreeOverview } from '../property-intake/types';
import { latestData, storedSpecialists } from '../specialists';
import { describeInputs } from '../specialists/inputs';
import type { ReportLang } from './types';

type Lg = ReportLang;
export interface SpecBlock {
  name: string; reason: string; key?: { label: string; value: string }; cmp?: { label: string; unit?: string; a: { label: string; value: number }; b: { label: string; value: number }; limit?: { label: string; value: number } };
  text: string; rec?: string; note?: string; needs: string[]; img?: 'moisture' | 'energy' | 'electrical'; inputs?: string[]; inputsTitle?: string;
}
export interface PhotoIn { bytes: Buffer; mime: string; caption: string; note?: string; from: 'materials' | 'visit' }
export interface PlanRow { problem: string; action: string; who: string }
export type Block =
  | { t: 'h'; text: string }
  | { t: 'p'; text: string; muted?: boolean }
  | { t: 'ul'; items: string[] }
  | { t: 'kv'; rows: Array<[string, string]> }
  | { t: 'spec'; spec: SpecBlock }
  | { t: 'stats'; items: Array<{ label: string; value: number; tone: 'ink' | 'ok' | 'bad' | 'blue' }> }
  | { t: 'gallery'; photos: PhotoIn[]; labels: { materials: string; visit: string } }
  | { t: 'plan'; head: [string, string, string, string]; groups: Array<{ title: string; rows: PlanRow[] }> };
export interface SummaryDoc { lang: Lg; dir: 'ltr' | 'rtl'; title: string; subtitle: string; blocks: Block[]; disclaimer: string; footer: string; brand?: string }

const L: Record<Lg, Record<string, string>> = {
  en: { matOnly: 'Photos added, not rated yet', fr: 'Seen during the free inspection', frSign: 'worth a professional check', sq: 'Questions to the seller: what is already known', qSeller: 'The seller answered (his word, not verified)', qBuyer: 'You checked it yourself', qPartial: 'Partly checked', qNone: 'The seller did not answer', stOk: 'nothing found', stAttn: 'a problem was seen', stNa: 'could not be checked', calc: 'What the calculations of the specialists show:', prelim: 'Preliminary assessment of the property', report: 'Property inspection report', s1: 'The property and the price', s2: 'The Little Engineer’s overall view', s3: 'Main problems and contradictions', s4: 'What the specialists found', s5: 'What is still unknown', s7: 'Before you buy', price: 'Price', where: 'Where', systems: 'Building services', included: 'Included in the sale', seen: 'Seen at the visit', why: 'Why', fict: 'Fictional example data, not measurements.', need: 'To calculate, this is still needed', disc: 'This is a preliminary assessment. It does not find every defect and does not replace an engineer, a lawyer or a notary.', foot: 'Your Little Engineer', spE: 'Energy Efficiency Engineer', spM: 'Moisture Engineer', spL: 'Electrical Engineer', none: 'Nothing to add yet.', date: 'Date' },
  ru: { matOnly: 'Есть фото без оценки', fr: 'Замечено при свободном осмотре', frSign: 'стоит проверить специалисту', sq: 'Вопросы продавцу: что уже выяснено', qSeller: 'Продавец ответил (со слов, не проверено)', qBuyer: 'Вы проверили сами', qPartial: 'Проверено частично', qNone: 'Продавец не ответил', stOk: 'замечаний нет', stAttn: 'замечено', stNa: 'проверить не удалось', calc: 'Что показали расчёты специалистов:', prelim: 'Предварительная оценка объекта', report: 'Отчёт об осмотре объекта', s1: 'Объект и цена', s2: 'Общее заключение Маленького инженера', s3: 'Существенные проблемы и противоречия', s4: 'Что нашли специалисты', s5: 'Что пока неизвестно', s7: 'Перед покупкой', price: 'Цена', where: 'Где', systems: 'Инженерные системы', included: 'Входит в продажу', seen: 'Замечено при осмотре', why: 'Зачем', fict: 'Вымышленные данные примера, не измерения.', need: 'Чтобы посчитать, ещё нужно', disc: 'Это предварительная оценка. Она не находит все дефекты и не заменяет инженера, юриста или нотариуса.', foot: 'Твой Маленький инженер', spE: 'Инженер по энергоэффективности', spM: 'Инженер по сырости', spL: 'Инженер-электрик', none: 'Пока добавить нечего.', date: 'Дата' },
  sr: { matOnly: 'Ima slika bez ocene', fr: 'Uočeno tokom slobodnog pregleda', frSign: 'vredi da proveri stručnjak', sq: 'Pitanja prodavcu: šta je već poznato', qSeller: 'Prodavac je odgovorio (po njegovim rečima, nije provereno)', qBuyer: 'Proverili ste sami', qPartial: 'Delimično provereno', qNone: 'Prodavac nije odgovorio', stOk: 'nema primedbi', stAttn: 'uočen problem', stNa: 'nije moglo da se proveri', calc: 'Šta pokazuju proračuni stručnjaka:', prelim: 'Preliminarna procena nekretnine', report: 'Izveštaj o pregledu nekretnine', s1: 'Nekretnina i cena', s2: 'Opšti utisak Malog inženjera', s3: 'Glavni problemi i protivrečnosti', s4: 'Šta su stručnjaci utvrdili', s5: 'Šta je još nepoznato', s7: 'Pre kupovine', price: 'Cena', where: 'Gde', systems: 'Instalacije', included: 'Ulazi u prodaju', seen: 'Viđeno na pregledu', why: 'Zašto', fict: 'Izmišljeni podaci primera, ne merenja.', need: 'Da bi se izračunalo, još treba', disc: 'Ovo je preliminarna procena. Ne otkriva sve nedostatke i ne zamenjuje inženjera, advokata ili notara.', foot: 'Tvoj Mali inženjer', spE: 'Inženjer za energetsku efikasnost', spM: 'Inženjer za vlagu', spL: 'Inženjer elektrotehnike', none: 'Za sada nema šta da se doda.', date: 'Datum' },
  he: { matOnly: 'יש תמונות ללא הערכה', fr: 'נראה בסיור החופשי', frSign: 'כדאי שמומחה יבדוק', sq: 'שאלות למוכר: מה כבר ידוע', qSeller: 'המוכר ענה (לפי דבריו, לא מאומת)', qBuyer: 'בדקת בעצמך', qPartial: 'נבדק חלקית', qNone: 'המוכר לא ענה', stOk: 'לא נמצא דבר', stAttn: 'נראתה בעיה', stNa: 'לא ניתן היה לבדוק', calc: 'מה שהראו חישובי המומחים:', prelim: 'הערכה ראשונית של הנכס', report: 'דוח בדיקת הנכס', s1: 'הנכס והמחיר', s2: 'התרשמות כללית של המהנדס הקטן', s3: 'בעיות עיקריות וסתירות', s4: 'מה מצאו המומחים', s5: 'מה עדיין לא ידוע', s7: 'לפני הקנייה', price: 'מחיר', where: 'איפה', systems: 'מערכות הבניין', included: 'כלול במכירה', seen: 'נראה בביקור', why: 'למה', fict: 'נתוני דוגמה בדויים, לא מדידות.', need: 'כדי לחשב עדיין חסר', disc: 'זו הערכה ראשונית. היא לא מוצאת כל ליקוי ולא מחליפה מהנדס, עורך דין או נוטריון.', foot: 'המהנדס הקטן שלך', spE: 'מהנדס יעילות אנרגטית', spM: 'מהנדס רטיבות', spL: 'מהנדס חשמל', none: 'אין עדיין מה להוסיף.', date: 'תאריך' },
};

// K-037: labels of the final report (summary, gallery, action plan, statuses) and who to call per inspection section
const LX: Record<Lg, Record<string, string>> = {
  en: { inp: 'Input data of the calculation', brand: 'Your Little Engineer', sum: 'The inspection in numbers', sTotal: 'Items in the plan', sChecked: 'Checked', sAttn: 'Remarks', sCrit: 'Important, not checked', gal: 'Photos of the property', galMat: 'from the materials', galVisit: 'from the inspection', plan: 'Recommended actions', pPrio: 'Priority', pProb: 'Problem', pAct: 'Recommended action', pWho: 'Who to involve', g1: 'Needed before deciding to buy', g2: 'Recommended after buying', g3: 'Possible improvements later', actCheck: 'Check before buying', actPro: 'Have a professional check it', actData: 'Get the data for the calculation', preView: 'Before the inspection the engineer noted', demoNote: 'Demo house: all data are fictional; this is not a real property.', stConf: 'per documents', stRep: 'per the listing or seller', civil: 'Structural engineer', plumber: 'Plumber', gas: 'Gas heating technician', manager: 'Building manager', lawyer: 'Lawyer or notary' },
  ru: { inp: 'Исходные данные расчёта', brand: 'Your Little Engineer', sum: 'Осмотр в цифрах', sTotal: 'Пунктов в плане', sChecked: 'Проверено', sAttn: 'Замечания', sCrit: 'Важные не проверены', gal: 'Фотографии объекта', galMat: 'из материалов', galVisit: 'с осмотра', plan: 'План рекомендуемых мероприятий', pPrio: 'Приоритет', pProb: 'Проблема', pAct: 'Рекомендуемое мероприятие', pWho: 'Кого привлечь', g1: 'Необходимо до решения о покупке', g2: 'Рекомендуется после покупки', g3: 'Возможные улучшения в перспективе', actCheck: 'Проверить до покупки', actPro: 'Проверка специалистом', actData: 'Получить данные для расчёта', preView: 'До осмотра инженер отметил', demoNote: 'Демонстрационный дом: все данные вымышленные, это не реальный объект.', stConf: 'по документам', stRep: 'со слов продавца или объявления', civil: 'Инженер-строитель', plumber: 'Сантехник', gas: 'Специалист по газовому отоплению', manager: 'Управляющая компания', lawyer: 'Юрист или нотариус' },
  sr: { inp: 'Ulazni podaci proračuna', brand: 'Your Little Engineer', sum: 'Pregled u brojevima', sTotal: 'Stavki u planu', sChecked: 'Provereno', sAttn: 'Primedbe', sCrit: 'Važno, nije provereno', gal: 'Fotografije nekretnine', galMat: 'iz materijala', galVisit: 'sa pregleda', plan: 'Plan preporučenih mera', pPrio: 'Prioritet', pProb: 'Problem', pAct: 'Preporučena mera', pWho: 'Koga angažovati', g1: 'Potrebno pre odluke o kupovini', g2: 'Preporučeno posle kupovine', g3: 'Moguća poboljšanja kasnije', actCheck: 'Proveriti pre kupovine', actPro: 'Provera stručnjaka', actData: 'Pribaviti podatke za proračun', preView: 'Pre pregleda inženjer je naveo', demoNote: 'Demonstraciona kuća: svi podaci su izmišljeni, ovo nije stvarna nekretnina.', stConf: 'po dokumentima', stRep: 'po oglasu ili prodavcu', civil: 'Građevinski inženjer', plumber: 'Vodoinstalater', gas: 'Serviser grejanja na gas', manager: 'Upravnik zgrade', lawyer: 'Advokat ili notar' },
  he: { inp: 'נתוני הקלט של החישוב', brand: 'Your Little Engineer', sum: 'הבדיקה במספרים', sTotal: 'פריטים בתוכנית', sChecked: 'נבדקו', sAttn: 'הערות', sCrit: 'חשובים שלא נבדקו', gal: 'תמונות הנכס', galMat: 'מהחומרים', galVisit: 'מהבדיקה', plan: 'תוכנית הפעולות המומלצות', pPrio: 'עדיפות', pProb: 'בעיה', pAct: 'פעולה מומלצת', pWho: 'את מי לערב', g1: 'נחוץ לפני ההחלטה לקנות', g2: 'מומלץ אחרי הקנייה', g3: 'שיפורים אפשריים בהמשך', actCheck: 'לבדוק לפני הקנייה', actPro: 'בדיקה של איש מקצוע', actData: 'להשיג נתונים לחישוב', preView: 'לפני הבדיקה המהנדס ציין', demoNote: 'בית הדגמה: כל הנתונים בדויים, זה לא נכס אמיתי.', stConf: 'לפי המסמכים', stRep: 'לפי המודעה או המוכר', civil: 'מהנדס בניין', plumber: 'שרברב', gas: 'טכנאי חימום בגז', manager: 'חברת הניהול', lawyer: 'עורך דין או נוטריון' },
};
const WHO: Record<string, string> = { site: 'civil', foundation: 'civil', walls: 'civil', stairs: 'civil', roof: 'civil', envelope: 'spE', interior: 'spM', water: 'plumber', sewage: 'plumber', heating: 'gas', electrical: 'spL', common: 'manager', documents: 'lawyer' };
// a specialist's advice that is meant for the time before the decision (words of the five languages)
const BEFORE = /\bbefore\b|до (покупки|принятия|решения|сделки|предложени|подписан)|перед (покупкой|сделкой|решением)|\bpre (kupovine|nego|odluke|ponude)|пре (куповине|него|одлуке)|לפני/i;

const num = (v: number, lang: Lg): string => { const r = String(Math.round(v * 10) / 10); return lang === 'ru' || lang === 'sr' ? r.replace('.', ',') : r; };
const ltr = (lang: Lg, t: string): string => (lang === 'he' ? `\u2068${t}\u2069` : t);
const uniq = (a: string[]): string[] => { const seen = new Set<string>(); return a.map((x) => x.trim()).filter((x) => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase())); };

export function buildSummaryDoc(agg: CaseAggregate, ov: FreeOverview | null, lang: Lg, now = new Date(), questions: SellerQuestionView[] = [], tx: (s: string) => string = (s) => s, stage?: 'prelim' | 'final', extra: { photos?: PhotoIn[]; demo?: boolean } = {}): SummaryDoc {
  const S = L[lang], SX = LX[lang];
  const roleOf = (el: string | null | undefined): string => { const k = WHO[el ?? ''] ?? 'civil'; return (S as Record<string, string>)[k] ?? SX[k]; };
  const X = (v: string | null | undefined): string => (v ? professionalNames(tx(v)) : ''); // K-037: professions, never personal names
  const talk: EngineerTalk | null = (() => { const e = [...agg.events].reverse().find((x) => x.eventType === 'analysis.talk'); return (e?.payload as { talk?: EngineerTalk } | undefined)?.talk ?? null; })();
  const draft = latestDraft(agg);
  const card = ov?.ai?.card;
  const sessionId = agg.sessions.length ? agg.sessions[agg.sessions.length - 1].id : null;
  // K-031: the preliminary report is made from the materials and the analysis only; the final one adds the inspection results
  const visit = stage === 'prelim' ? [] : agg.checklist.filter((i) => i.sessionId === sessionId && i.section !== 'free'); // free-inspection photos have their own section below
  const manualBack = (id: string) => agg.events.some((e) => e.eventType === 'checklist.item_updated' && e.payload.item_id === id && e.payload.to_status === 'not_checked' && !!e.payload.from_status && e.payload.from_status !== 'not_checked');
  const eff = (i: { id: string; status: string; comment?: string | null }): string => (i.status === 'not_checked' && (i.comment ?? '').trim() && !manualBack(i.id) ? 'attention' : i.status);
  const freeItems = stage === 'prelim' ? [] : agg.checklist.filter((i) => i.sessionId === sessionId && i.section === 'free');
  const inspected = visit.some((i) => i.status !== 'not_checked');
  const blocks: Block[] = [];

  const final = stage === 'final';
  if (extra.demo) blocks.push({ t: 'p', text: SX.demoNote, muted: true });
  const crit = new Set((ov?.focusAreas ?? []).flatMap((f) => (f as { checklistCodes?: string[] }).checklistCodes ?? []));
  const critOpen = visit.filter((i) => crit.has(i.code) && eff(i) === 'not_checked');
  if (final && visit.length) {
    blocks.push({ t: 'h', text: SX.sum });
    blocks.push({ t: 'stats', items: [
      { label: SX.sTotal, value: visit.length, tone: 'ink' }, { label: SX.sChecked, value: visit.filter((i) => eff(i) !== 'not_checked').length, tone: 'ok' },
      { label: SX.sAttn, value: visit.filter((i) => eff(i) === 'attention').length, tone: 'bad' }, { label: SX.sCrit, value: critOpen.length, tone: 'blue' }] });
  }
  // 1. property and price
  const rows: Array<[string, string]> = [];
  if (card?.price) rows.push([S.price, ltr(lang, `${card.price.amount.toLocaleString('en-US').replace(/,/g, ' ')} ${card.price.currency ?? ''}`.trim())]);
  if (card?.location?.length) rows.push([S.where, uniq(card.location.map((x) => X(x.text))).join('; ')]);
  // K-037: where a fact comes from: documents or the listing/seller (unverified)
  for (const f of card?.facts ?? []) rows.push([X(f.label), X(f.value) + ((f as { status?: string }).status === 'confirmed' ? ` (${SX.stConf})` : (f as { status?: string }).status === 'reported' ? ` (${SX.stRep})` : '')]);
  if (card?.systems?.length) rows.push([S.systems, uniq(card.systems.map((x) => X(x.text))).join('; ')]);
  if (card?.included?.length) rows.push([S.included, uniq(card.included.map((x) => X(x.text))).join('; ')]);
  blocks.push({ t: 'h', text: S.s1 });
  blocks.push({ t: 'p', text: X(card?.title || ov?.identity.title || '') });
  if (rows.length) blocks.push({ t: 'kv', rows: rows.slice(0, 14) });

  const specs = storedSpecialists(agg.events, lang);
  const specName: Record<string, string> = { energy: S.spE, moisture: S.spM, electrical: S.spL };
  // 2. overall view
  const overall = X(talk?.summary || draft?.summary);
  blocks.push({ t: 'h', text: S.s2 });
  if (overall) blocks.push(final && inspected && talk?.summary ? { t: 'p', text: `${SX.preView}: ${overall}`, muted: true } : { t: 'p', text: overall });
  if (talk?.liked?.length) blocks.push({ t: 'ul', items: talk.liked.slice(0, 3).map(X) });
  // the calculated results of the specialists belong to the overall view, not only to their own cards
  const calc = specs.filter((x) => x.view?.keyResult).map((x) => `${specName[x.specialist]}: ${X(x.view!.keyResult!.label)} ${ltr(lang, `${X(x.view!.keyResult!.value)}${x.view!.keyResult!.unit ? ` ${x.view!.keyResult!.unit}` : ''}`)}`);
  if (calc.length) { blocks.push({ t: 'p', text: S.calc }); blocks.push({ t: 'ul', items: calc }); }

  // 3. problems and contradictions (+ what was seen at the visit)
  const seen = visit.filter((i) => eff(i) === 'attention').map((i) => `${S.seen}: ${X(((i.titleI18n as unknown as Record<string, string> | undefined)?.[lang]) || i.title)}${i.comment?.trim() ? ` — ${X(i.comment.trim())}` : ''}`);
  const problems = uniq([...(talk?.doubts ?? []), ...(draft?.contradictions ?? []), ...(draft?.risks ?? [])].map(X)).slice(0, 6);
  const photoOnly = visit.filter((i) => eff(i) === 'not_checked' && agg.evidence.some((e) => e.itemId === i.id && e.status !== 'deleted'));
  if (photoOnly.length) seen.push(`${S.matOnly}: ${photoOnly.slice(0, 6).map((i) => ((i.titleI18n as unknown as Record<string, string> | undefined)?.[lang]) || X(i.title)).join('; ')}`);
  if (problems.length || seen.length) { blocks.push({ t: 'h', text: S.s3 }); blocks.push({ t: 'ul', items: [...problems, ...seen.slice(0, 5)] }); }

  // 3a. free inspection: what the photos show, put into engineering sections (possible signs, not measurements)
  {
    const fr = stage === 'prelim' ? null : latestFreeReview(agg.events);
    if (fr?.observations.length) {
      const pickL = (m: unknown, fb: string): string => { const o = (m ?? {}) as Record<string, string>; return o[lang] || o.en || fb; };
      const note = (id: string) => freeItems.find((i) => i.id === id)?.comment?.trim() ?? '';
      const lines = [...fr.observations].sort((a, b) => Number(b.concern) - Number(a.concern)).slice(0, 8)
        .map((o) => `${pickL((ELEMENTS[o.element] ?? { label: {} }).label, o.element)}: ${X(o.observation)}${note(o.itemId) ? ` (${X(note(o.itemId))})` : ''}${o.concern ? ` — ${S.frSign}` : ''}`);
      blocks.push({ t: 'h', text: S.fr }); blocks.push({ t: 'ul', items: lines });
    }
  }

  // 4. specialists
  const needs: string[] = [];
  if (specs.length) {
    blocks.push({ t: 'h', text: S.s4 });
    for (const x of specs) {
      const v = x.view;
      if (!v?.keyResult) needs.push(...(v?.needs ?? []).map(X));
      blocks.push({ t: 'spec', spec: {
        // K-038: the input data of the calculation with units and where they come from (demo data or the buyer's own)
        ...(() => { const ld = latestData(agg.events, x.specialist); return ld && v?.keyResult ? { inputsTitle: SX.inp, inputs: describeInputs(x.specialist, ld.values, lang, ld.source).filter((i) => i.unit || typeof i.value === 'number').map((i) => `${X(i.label)}: ${typeof i.value === 'number' ? (lang === 'ru' || lang === 'sr' ? String(i.value).replace('.', ',') : String(i.value)) : X(String(i.value))}${i.unit ? ` ${i.unit}` : ''}`).concat([`(${X(describeInputs(x.specialist, ld.values, lang, ld.source)[0]?.source ?? '')})`]) } : {}; })(),
        img: x.specialist as SpecBlock['img'], name: specName[x.specialist], reason: X(x.reason), needs: v?.keyResult ? [] : (v?.needs ?? []).slice(0, 5).map(X),
        key: v?.keyResult ? { label: X(v.keyResult.label), value: ltr(lang, `${X(v.keyResult.value)}${v.keyResult.unit ? ` ${v.keyResult.unit}` : ''}`) } : undefined,
        cmp: v?.comparison ? { label: X(v.comparison.label), unit: v.comparison.unit, a: { ...v.comparison.before, label: X(v.comparison.before.label) }, b: { ...v.comparison.after, label: X(v.comparison.after.label) }, limit: v.comparison.limit ? { ...v.comparison.limit, label: X(v.comparison.limit.label) } : undefined } : undefined,
        text: X(v?.explanation || x.summary || ''), rec: v?.recommendation ? X(v.recommendation) : undefined, note: x.dataSource === 'example' ? S.fict : undefined,
      } });
    }
  }

  // 5a. seller questions: what is already known (the seller's answers and the buyer's own observations, kept apart)
  {
    const pick = (m: unknown, fallback: string): string => { const o = (m ?? {}) as Record<string, string>; return o[lang] || o.en || fallback; };
    const lite: QItemLite[] = visit.map((i) => ({ id: i.id, element: i.element ?? null, status: eff(i), comment: i.comment ?? '', title: pick(i.titleI18n, i.title), guidance: pick((i as unknown as { guidanceI18n?: unknown }).guidanceI18n, '') }));
    const labels = Object.fromEntries(Object.entries(ELEMENTS).map(([k, v]) => [k, pick(v.label, k)]));
    const plan = (ov?.ai?.sellerQuestions ?? []).map((p) => ({ text: p.text, element: p.element ?? null }));
    const stText = (s: string) => (s === 'ok' ? S.stOk : s === 'attention' ? S.stAttn : S.stNa);
    const lines: string[] = [];
    for (const q of questions) {
      const st = deriveQuestionState({ text: q.text, itemId: q.itemId, status: q.status, answers: q.answers }, lite, plan, labels);
      if (st.kind === 'open') continue;
      const qt = (q.translations ?? []).find((x) => !x.answerId && x.targetLang === lang)?.text ?? X(q.text);
      if (st.kind === 'answered') {
        const a = q.answers[q.answers.length - 1];
        const at = (q.translations ?? []).find((x) => x.answerId === a.id && x.targetLang === lang)?.text ?? X(a.text);
        lines.push(`${qt} ${S.qSeller}: ${at}`);
      } else if (st.kind === 'no_answer') lines.push(`${qt} ${S.qNone}.`);
      else {
        const obs = st.observations.slice(0, 2).map((o) => `${X(o.title)}: ${o.status === 'not_checked' ? '' : `${stText(o.status)}${o.comment ? '; ' : ''}`}${X(o.comment)}`).join(' | ');
        lines.push(`${qt} ${st.kind === 'partial' ? `${S.qPartial} (${st.done}/${st.total})` : S.qBuyer}: ${obs}`);
      }
    }
    if (lines.length) { blocks.push({ t: 'h', text: S.sq }); blocks.push({ t: 'ul', items: lines.slice(0, 8) }); }
  }

  // 5. unknowns
  const unknown = uniq([...(talk?.unknown ?? []).map(X), ...(draft?.unknowns ?? []).map(X), ...needs]).slice(0, 8);
  if (unknown.length) { blocks.push({ t: 'h', text: S.s5 }); blocks.push({ t: 'ul', items: unknown }); }

  // 7. recommendations (section 6, possible costs, appears only when there is a basis for an estimate: none is stored yet)
  const recs = uniq([...specs.map((x) => X(x.view?.recommendation ?? '')), ...(draft?.nextSteps ?? []).map(X)]).slice(0, 8);
  if (final) {
    // K-037: the action plan is put together from what the case already holds (inspection remarks, specialists' advice and
    // calculations); nothing is analysed again, no defect, cost or measurement is added.
    const g1: PlanRow[] = [], g2: PlanRow[] = [], g3: PlanRow[] = [];
    for (const i of critOpen.slice(0, 6)) g1.push({ problem: X(((i.titleI18n as unknown as Record<string, string> | undefined)?.[lang]) || i.title), action: SX.actCheck, who: roleOf(i.element) });
    for (const i of visit.filter((v) => eff(v) === 'attention').slice(0, 8)) g1.push({ problem: `${X(((i.titleI18n as unknown as Record<string, string> | undefined)?.[lang]) || i.title)}${i.comment?.trim() ? ` — ${X(i.comment.trim())}` : ''}`, action: SX.actPro, who: roleOf(i.element) });
    const fr2 = stage === 'final' ? latestFreeReview(agg.events) : null;
    for (const o of (fr2?.observations ?? []).filter((o) => o.concern).slice(0, 4)) g1.push({ problem: X(o.observation), action: SX.actPro, who: o.specialist ? specName[o.specialist] : roleOf(o.element) });
    for (const x of specs) {
      const v = x.view; const who = specName[x.specialist];
      if (!v?.keyResult) { g1.push({ problem: `${specName[x.specialist]}: ${X(v?.needs?.[0] ?? x.reason ?? '')}`, action: SX.actData, who }); continue; }
      const what = `${specName[x.specialist]}: ${X(v.keyResult.label)} ${X(v.keyResult.value)}${v.keyResult.unit ? ` ${v.keyResult.unit}` : ''}`;
      if (v.recommendation) (BEFORE.test(v.recommendation) ? g1 : g2).push({ problem: what, action: X(v.recommendation), who });
      if (v.comparison) g3.push({ problem: `${specName[x.specialist]}: ${X(v.comparison.label)}`, action: `${X(v.comparison.before.label)} ${num(v.comparison.before.value, lang)}${v.comparison.unit ? ` ${v.comparison.unit}` : ''} → ${X(v.comparison.after.label)} ${num(v.comparison.after.value, lang)}${v.comparison.unit ? ` ${v.comparison.unit}` : ''}`, who: specName[x.specialist] });
    }
    for (const n of (draft?.nextSteps ?? []).slice(0, 3)) g1.push({ problem: X(n), action: SX.actCheck, who: roleOf(null) });
    const groups = [{ title: SX.g1, rows: g1.slice(0, 14) }, { title: SX.g2, rows: g2 }, { title: SX.g3, rows: g3 }].filter((g) => g.rows.length);
    if (groups.length) { blocks.push({ t: 'h', text: SX.plan }); blocks.push({ t: 'plan', head: [SX.pPrio, SX.pProb, SX.pAct, SX.pWho], groups }); }
    if (extra.photos?.length) { blocks.push({ t: 'h', text: SX.gal }); blocks.push({ t: 'gallery', photos: extra.photos.map((ph) => ({ ...ph, caption: X(ph.caption), note: ph.note ? X(ph.note) : undefined })), labels: { materials: SX.galMat, visit: SX.galVisit } }); }
  } else if (recs.length) { blocks.push({ t: 'h', text: S.s7 }); blocks.push({ t: 'ul', items: recs }); }

  const date = now.toISOString().slice(0, 10);
  return { lang, dir: lang === 'he' ? 'rtl' : 'ltr', title: stage === 'prelim' ? S.prelim : stage === 'final' || inspected ? S.report : S.prelim, subtitle: `${S.date}: ${date}`, blocks, disclaimer: S.disc, footer: S.foot, brand: SX.brand };
}

// ---------------------------------------------------------------- HTML
const CSS = `:root{--paper:#f6f1e7;--surface:#fffdf8;--ink:#2b2f36;--muted:#5a5f68;--rule:#b9b3a6;--blue:#2f5f93;--blue-t:#e6eef7;--ok:#2f6b3a;--bad:#c2491a}
*{box-sizing:border-box}body{margin:0;font:15px/1.5 'IBM Plex Sans','IBM Plex Sans Hebrew',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;color:var(--ink);background:var(--paper)}
main{max-width:760px;margin:0 auto;padding:22px 16px 40px}h1{font-size:26px;line-height:1.15;margin:0 0 2px}.sub{color:var(--muted);font-size:13px}
h2{font-size:17px;margin:22px 0 6px;padding-block-end:5px;border-block-end:2px solid var(--ink);break-after:avoid}p{margin:6px 0}ul{margin:6px 0;padding-inline-start:20px}li{margin:4px 0}
.kv{display:grid;grid-template-columns:minmax(120px,32%) 1fr;gap:3px 12px;font-size:14px}.kv b{font-weight:600}
.spec{border:2px solid var(--ink);border-radius:12px;background:var(--surface);padding:10px 14px;margin:10px 0;break-inside:avoid}.spec h3{margin:0 0 2px;font-size:16px}.why{color:var(--muted);font-size:13px}
.key{margin:6px 0}.key small{display:block;color:var(--muted)}.key b{font-size:26px;color:var(--blue)}
.bar{display:grid;grid-template-columns:34% 1fr auto;gap:6px;align-items:center;margin:3px 0;font-size:13px}.bg{background:#e9e4d8;border-radius:6px;height:11px}.fg{height:11px;border-radius:6px;background:var(--bad)}.fg.b{background:var(--ok)}
.note{color:var(--muted);font-size:13px}.disc{margin:20px 0 0;padding:10px 14px;border:2px solid var(--blue);border-radius:12px;background:var(--blue-t);font-size:14px}footer{margin-top:14px;color:var(--muted);font-size:12px}
.brand{display:flex;align-items:center;gap:12px;border-block-end:3px solid var(--ink);padding-block-end:8px;margin-block-end:12px}.brand img{width:54px;height:61px}.brand b{font-size:18px;color:var(--blue)}.brand span{display:block;font-size:12px;color:var(--muted)}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin:8px 0}.stat{border:2px solid var(--ink);border-radius:10px;background:var(--surface);padding:8px 10px}.stat b{display:block;font-size:24px;line-height:1.1}.stat small{color:var(--muted);font-size:12px}.stat.ok b{color:var(--ok)}.stat.bad b{color:var(--bad)}.stat.blue b{color:var(--blue)}
.spec .sh{display:flex;align-items:center;gap:10px}.spec .sh img{width:46px;height:52px;flex:0 0 auto}
.gal{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.gal figure{margin:0;break-inside:avoid}.gal img{width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:8px;border:1px solid var(--rule)}.gal figcaption{font-size:12px;line-height:1.35}.gal figcaption small{display:block;color:var(--muted)}
table.plan{width:100%;border-collapse:collapse;font-size:13px}table.plan th,table.plan td{border:1px solid var(--rule);padding:5px 7px;vertical-align:top;text-align:start}table.plan th{background:var(--blue-t)}table.plan tr.g td{background:#f3e6d8;font-weight:600}
@media(max-width:560px){.stats{grid-template-columns:repeat(2,1fr)}.gal{grid-template-columns:repeat(2,1fr)}}
@page{size:A4;margin:16mm 14mm}@media print{body{background:#fff}main{max-width:none;padding:0}}`;

const bars = (c: NonNullable<SpecBlock['cmp']>, lang: Lg): string => {
  const mx = Math.max(c.a.value, c.b.value, c.limit?.value ?? 0, 1);
  const over = (v: number) => (c.limit ? v > c.limit.value : false);
  const row = (b: { label: string; value: number }, cls: string) => `<div class="bar"><span>${esc(b.label)}</span><div class="bg"><div class="fg ${cls}" style="width:${Math.max(3, Math.round((b.value / mx) * 100))}%"></div></div><b${over(b.value) ? ' style="color:#c2491a"' : ''}>${over(b.value) ? '! ' : ''}${num(b.value, lang)}${c.unit ? ` ${esc(c.unit)}` : ''}</b></div>`;
  const lim = c.limit ? `<div class="bar"><span>${esc(c.limit.label)}</span><div class="bg"><div class="fg" style="width:${Math.max(3, Math.round((c.limit.value / mx) * 100))}%;background:#2b2f36"></div></div><b>${num(c.limit.value, lang)}${c.unit ? ` ${esc(c.unit)}` : ''}</b></div>` : '';
  return `<div><div class="note">${esc(c.label)}</div>${row(c.a, over(c.a.value) ? '' : 'b')}${row(c.b, over(c.b.value) || !c.limit ? '' : 'b')}${lim}</div>`;
};

export function renderSummaryHtml(d: SummaryDoc): string {
  const S = L[d.lang];
  const body = d.blocks.map((b) => {
    switch (b.t) {
      case 'h': return `<h2>${esc(b.text)}</h2>`;
      case 'p': return `<p${b.muted ? ' class="note"' : ''}>${esc(b.text)}</p>`;
      case 'ul': return `<ul>${b.items.map((i) => `<li>${esc(i)}</li>`).join('')}</ul>`;
      case 'kv': return `<div class="kv">${b.rows.map(([k, v]) => `<b>${esc(k)}</b><span>${esc(v)}</span>`).join('')}</div>`;
      case 'stats': return `<div class="stats">${b.items.map((x) => `<div class="stat ${x.tone}"><b>${x.value}</b><small>${esc(x.label)}</small></div>`).join('')}</div>`;
      case 'gallery': return `<div class="gal">${b.photos.map((ph) => `<figure><img src="data:${ph.mime};base64,${ph.bytes.toString('base64')}" alt="${esc(ph.caption)}"><figcaption>${esc(ph.caption)}${ph.note ? `<small>${esc(ph.note)}</small>` : ''}<small>${esc(ph.from === 'visit' ? b.labels.visit : b.labels.materials)}</small></figcaption></figure>`).join('')}</div>`;
      case 'plan': return `<table class="plan"><thead><tr>${b.head.slice(1).map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${b.groups.map((g) => `<tr class="g"><td colspan="3">${esc(b.head[0])}: ${esc(g.title)}</td></tr>${g.rows.map((r) => `<tr><td>${esc(r.problem)}</td><td>${esc(r.action)}</td><td>${esc(r.who)}</td></tr>`).join('')}`).join('')}</tbody></table>`;
      case 'spec': { const s = b.spec; return `<section class="spec"><div class="sh">${s.img ? `<img src="${artDataUri(s.img)}" alt="">` : ''}<h3>${esc(s.name)}</h3></div>${s.reason ? `<div class="why">${esc(S.why)}: ${esc(s.reason)}</div>` : ''}`
        + (s.key ? `<div class="key"><small>${esc(s.key.label)}</small><b>${esc(s.key.value)}</b></div>` : '') + (s.cmp ? bars(s.cmp, d.lang) : '')
        + (s.inputs?.length ? `<p class="note">${esc(s.inputsTitle ?? '')}: ${s.inputs.map(esc).join('; ')}</p>` : '')
        + (s.text ? `<p>${esc(s.text)}</p>` : '') + (s.rec ? `<p>${esc(s.rec)}</p>` : '')
        + (s.needs.length ? `<p class="note">${esc(S.need)}:</p><ul>${s.needs.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : '') + (s.note ? `<p class="note">${esc(s.note)}</p>` : '') + '</section>'; }
    }
  }).join('\n');
  return `<!doctype html><html lang="${d.lang === 'sr' ? 'sr-Latn' : d.lang}" dir="${d.dir}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(d.title)}</title><style>${CSS}</style></head><body><main><header class="brand"><img src="${artDataUri('main')}" alt=""><div><b>${esc(d.brand ?? 'Your Little Engineer')}</b><span>${esc(d.footer)}</span></div></header><h1>${esc(d.title)}</h1><div class="sub">${esc(d.subtitle)}</div>${body}<div class="disc">${esc(d.disclaimer)}</div><footer>${esc(d.footer)}</footer></main></body></html>`;
}

// ---------------------------------------------------------------- PDF (pdfkit; DejaVu Sans covers Latin, Cyrillic, Hebrew)
const req = createRequire(__filename);
const FONT = { regular: req.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'), bold: req.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf') };
const C = { ink: '#2b2f36', muted: '#5a5f68', rule: '#b9b3a6', blue: '#2f5f93', blueT: '#e6eef7', ok: '#2f6b3a', bad: '#c2491a' };
const M = { top: 40, bottom: 46, side: 46 };

export function renderSummaryPdf(d: SummaryDoc): Promise<Buffer> {
  const S = L[d.lang];
  const rtl = d.dir === 'rtl';
  const doc = new PDFDocument({ size: 'A4', margins: { top: M.top, bottom: M.bottom, left: M.side, right: M.side }, bufferPages: true, font: FONT.regular, lang: d.lang, displayTitle: true, compress: true,
    info: { Title: stripControls(d.title), Author: 'Your Little Engineer', Creator: 'Your Little Engineer', Producer: 'pdfkit', CreationDate: new Date(0) } });
  doc.registerFont('R', FONT.regular).registerFont('B', FONT.bold);
  const chunks: Buffer[] = [];
  doc.on('data', (b: Buffer) => chunks.push(b));
  const done = new Promise<Buffer>((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });
  const X = M.side, W = doc.page.width - M.side * 2;
  const ensure = (h: number) => { if (doc.y + h > doc.page.height - M.bottom) doc.addPage(); };

  const wrap = (text: string, width: number): string[] => {
    const out: string[] = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const cand = line ? `${line} ${word}` : word;
        if (doc.widthOfString(stripControls(cand)) <= width || !line) line = cand; else { out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  };
  const drawLine = (line: string, x: number, y: number, width: number) => {
    const runs = visualRunsRtl(line).filter((r) => r.text);
    let cx = x + width - runs.reduce((a, r) => a + doc.widthOfString(r.text), 0);
    for (const r of runs) { doc.text(r.text, cx, y, { lineBreak: false }); cx += doc.widthOfString(r.text); }
  };
  const height = (text: string, width: number) => (rtl ? wrap(text, width).length * doc.currentLineHeight(true) : doc.heightOfString(stripControls(text), { width }));
  /** Writes text in the box [x, x+width]; RTL lines are right-aligned and bidi-ordered. */
  const T = (text: string, x: number, width: number, font: 'R' | 'B' = 'R', size = 10, color = C.ink) => {
    doc.font(font).fontSize(size).fillColor(color);
    ensure(height(text, width) + 3);
    const y = doc.y;
    if (!rtl) { doc.text(stripControls(text), x, y, { width }); return; }
    const lh = doc.currentLineHeight(true); let cy = y;
    for (const line of wrap(text, width)) { if (line) drawLine(line, x, cy, width); cy += lh; }
    doc.x = x; doc.y = cy;
  };
  const gap = (n = 4) => { doc.y += n; };

  // K-037: brand header with the Little Engineer (no separate title page)
  { const y0 = doc.y, aw = 40, ah = 45; drawArt(doc, 'main', rtl ? X + W - aw : X, y0, aw, ah);
    const tx = rtl ? X : X + aw + 10, tw = W - aw - 10; doc.y = y0 + 8;
    T(d.brand ?? 'Your Little Engineer', tx, tw, 'B', 13, C.blue); T(d.footer, tx, tw, 'R', 8.5, C.muted);
    doc.y = Math.max(doc.y, y0 + ah) + 3; doc.save().lineWidth(2).moveTo(X, doc.y).lineTo(X + W, doc.y).stroke(C.ink).restore(); gap(10); doc.x = X; }
  T(d.title, X, W, 'B', 19, C.ink); T(d.subtitle, X, W, 'R', 9, C.muted); gap(2);
  for (const [bi, b] of d.blocks.entries()) {
    if (b.t === 'h') { ensure(d.blocks[bi + 1]?.t === 'spec' ? 40 + ((d.blocks[bi + 1] as { spec: SpecBlock }).spec.cmp ? 120 : 80) : d.blocks[bi + 1]?.t === 'gallery' ? 140 : 50); gap(7); T(b.text, X, W, 'B', 12); doc.save().lineWidth(1.4).moveTo(X, doc.y + 1).lineTo(X + W, doc.y + 1).stroke(C.ink).restore(); gap(6); }
    else if (b.t === 'p') { T(b.text, X, W, 'R', 10, b.muted ? C.muted : C.ink); gap(3); }
    else if (b.t === 'ul') { for (const it of b.items) { const bx = rtl ? X : X + 14, bw = W - 14; T(it, bx, bw); const yEnd = doc.y; const dotX = rtl ? X + W - 8 : X + 4; doc.circle(dotX, yEnd - height(it, bw) + 5, 1.6).fill(C.blue); doc.y = yEnd; gap(2); } }
    else if (b.t === 'kv') { const kw = W * 0.32; for (const [k, v] of b.rows) { const hh = Math.max(height(k, kw - 6), height(v, W - kw - 6)); ensure(hh + 4); const y0 = doc.y;
      if (rtl) { doc.y = y0; T(k, X + W - kw, kw, 'B', 10); const y1 = doc.y; doc.y = y0; T(v, X, W - kw - 6, 'R', 10); doc.y = Math.max(y1, doc.y); }
      else { T(k, X, kw - 6, 'B', 10); const y1 = doc.y; doc.y = y0; T(v, X + kw, W - kw, 'R', 10); doc.y = Math.max(y1, doc.y); } gap(3); } }
    else if (b.t === 'stats') {
      ensure(56); const y0 = doc.y, n = b.items.length, gw = 8, cw = (W - gw * (n - 1)) / n;
      b.items.forEach((it, k) => { const cx = rtl ? X + W - (k + 1) * cw - k * gw : X + k * (cw + gw);
        doc.save().lineWidth(1.4).roundedRect(cx, y0, cw, 48, 6).fillAndStroke('#fffdf8', C.ink).restore();
        doc.font('B').fontSize(18).fillColor(it.tone === 'ok' ? C.ok : it.tone === 'bad' ? C.bad : it.tone === 'blue' ? C.blue : C.ink).text(String(it.value), cx + 8, y0 + 5, { width: cw - 16, align: rtl ? 'right' : 'left', lineBreak: false });
        doc.y = y0 + 28; T(it.label, cx + 8, cw - 16, 'R', 8, C.muted); });
      doc.x = X; doc.y = y0 + 54;
    }
    else if (b.t === 'gallery') {
      const per = 4, gw = 8, cw = (W - gw * (per - 1)) / per, ih = cw * 0.72;
      for (let r = 0; r < b.photos.length; r += per) {
        const row = b.photos.slice(r, r + per);
        const capH = Math.max(...row.map((ph) => { doc.font('R').fontSize(7.5); return height(ph.caption + (ph.note ? `\n${ph.note}` : ''), cw) + 12; }));
        ensure(ih + Math.min(capH, 90) + 8); const y0 = doc.y; let yMax = y0;
        row.forEach((ph, k) => { const cx = rtl ? X + W - (k + 1) * cw - k * gw : X + k * (cw + gw);
          try { doc.image(ph.bytes, cx, y0, { fit: [cw, ih], align: 'center', valign: 'center' }); } catch { doc.save().rect(cx, y0, cw, ih).fill('#e9e4d8').restore(); }
          doc.y = y0 + ih + 3; T(ph.caption, cx, cw, 'B', 8); if (ph.note) T(ph.note, cx, cw, 'R', 7.5, C.muted); T(ph.from === 'visit' ? b.labels.visit : b.labels.materials, cx, cw, 'R', 7, C.muted);
          yMax = Math.max(yMax, doc.y); });
        doc.x = X; doc.y = yMax + 6;
      }
    }
    else if (b.t === 'plan') {
      const ws = [0.38, 0.4, 0.22].map((f) => W * f), pad = 4;
      const colX = (k: number) => { const off = ws.slice(0, k).reduce((a, v) => a + v, 0); return rtl ? X + W - off - ws[k] : X + off; };
      const head = b.head.slice(1); ensure(30); { const y0 = doc.y; doc.save().rect(X, y0, W, 16).fill(C.blueT).restore(); head.forEach((h, k) => { doc.y = y0 + 3; T(h, colX(k) + pad, ws[k] - pad * 2, 'B', 8.5); }); doc.x = X; doc.y = y0 + 18; }
      for (const g of b.groups) {
        ensure(34); const yg = doc.y; doc.save().rect(X, yg, W, 15).fill('#f3e6d8').restore(); doc.y = yg + 3; T(`${b.head[0]}: ${g.title}`, X + pad, W - pad * 2, 'B', 9); doc.x = X; doc.y = yg + 17;
        for (const r of g.rows) {
          const cells = [r.problem, r.action, r.who];
          const hh = Math.max(...cells.map((c, k) => { doc.font(k === 0 ? 'B' : 'R').fontSize(8.5); return height(c, ws[k] - pad * 2); })) + 8; ensure(hh); const y0 = doc.y;
          cells.forEach((c, k) => { doc.y = y0 + 3; T(c, colX(k) + pad, ws[k] - pad * 2, k === 0 ? 'B' : 'R', 8.5, k === 2 ? C.muted : C.ink); });
          doc.save().lineWidth(0.6).moveTo(X, y0 + hh).lineTo(X + W, y0 + hh).stroke(C.rule).restore(); doc.x = X; doc.y = y0 + hh + 1;
        }
        gap(4);
      }
    }
    else {
      const s = b.spec; ensure(s.cmp ? 120 : 80); gap(4); // the head of a specialist card stays with its first lines
      const top = doc.y; doc.save().rect(X, top, W, 3).fill(C.blue).restore(); gap(6);
      if (s.img) { const y0 = doc.y; drawArt(doc, s.img, rtl ? X + W - 6 - 34 : X + 6, y0, 34, 38); doc.y = y0 + 10; T(s.name, rtl ? X + 6 : X + 48, W - 54, 'B', 12); doc.y = Math.max(doc.y, y0 + 38) + 2; doc.x = X; }
      else T(s.name, X + 6, W - 12, 'B', 12); if (s.reason) T(`${S.why}: ${s.reason}`, X + 6, W - 12, 'R', 9, C.muted); gap(3);
      if (s.key) { T(s.key.label, X + 6, W - 12, 'R', 9, C.muted); T(s.key.value, X + 6, W - 12, 'B', 15, C.blue); gap(1); }
      if (s.cmp) {
        T(s.cmp.label, X + 6, W - 12, 'R', 9, C.muted); const mx = Math.max(s.cmp.a.value, s.cmp.b.value, 1);
        const lim = s.cmp.limit; const mx2 = Math.max(s.cmp.a.value, s.cmp.b.value, lim?.value ?? 0, 1);
        const rowsList: Array<[{ label: string; value: number }, string]> = [[s.cmp.a, lim ? (s.cmp.a.value > lim.value ? C.bad : C.ok) : C.bad], [s.cmp.b, lim ? (s.cmp.b.value > lim.value ? C.bad : C.ok) : C.ok]];
        if (lim) rowsList.push([lim, C.ink]);
        for (const [v, col] of rowsList) {
          ensure(18); const y0 = doc.y; const bw = (W - 12) * 0.4, bx = rtl ? X + 6 + 62 : X + 6 + (W - 12) * 0.38;
          const w = Math.max(4, (v.value / mx2) * bw);
          doc.save().rect(rtl ? bx + bw - w : bx, y0 + 2, w, 9).fill(col).restore();
          const lab = rtl ? X + 6 + 62 + bw + 6 : X + 6; const labW = rtl ? W - 12 - 62 - bw - 6 : (W - 12) * 0.38 - 6;
          doc.font('R').fontSize(8.5).fillColor(C.ink);
          let lb = v.label; while (lb.length > 4 && doc.widthOfString(stripControls(lb)) > labW) lb = lb.slice(0, -2).trimEnd() + '…';
          if (rtl) drawLine(lb, lab, y0, labW); else doc.text(stripControls(lb), lab, y0, { lineBreak: false });
          const isOver = !!lim && v !== lim && v.value > lim.value;
          const numX = rtl ? X + 6 : bx + bw + 6; doc.font('B').fillColor(isOver ? C.bad : C.ink).text(`${isOver ? '! ' : ''}${num(v.value, d.lang)}${s.cmp.unit ? ` ${s.cmp.unit}` : ''}`, numX, y0, { lineBreak: false });
          doc.x = X; doc.y = y0 + 13;
        }
        gap(2);
      }
      if (s.inputs?.length) { T(`${s.inputsTitle ?? ''}: ${s.inputs.join('; ')}`, X + 6, W - 12, 'R', 8.5, C.muted); gap(2); }
      if (s.text) { T(s.text, X + 6, W - 12, 'R', 10); gap(2); }
      if (s.rec) { T(s.rec, X + 6, W - 12, 'B', 10); gap(2); }
      if (s.needs.length) { T(`${S.need}:`, X + 6, W - 12, 'R', 9, C.muted); for (const n of s.needs) T(`• ${n}`, X + 12, W - 24, 'R', 9.5); }
      if (s.note) T(s.note, X + 6, W - 12, 'R', 8.5, C.muted);
      gap(4);
    }
  }
  gap(8); doc.font('R').fontSize(9.5); const h = height(d.disclaimer, W - 20) + 14; ensure(h + 4);
  const y0 = doc.y; doc.save().roundedRect(X, y0, W, h, 6).fill(C.blueT).restore(); doc.y = y0 + 7; T(d.disclaimer, X + 10, W - 20, 'R', 9.5);
  doc.y = y0 + h + 6;
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) { doc.switchToPage(i); doc.page.margins.bottom = 0; doc.font('R').fontSize(8).fillColor(C.muted).text(stripControls(`${d.footer} · ${i + 1}/${range.count}`), X, doc.page.height - 32, { width: W, align: rtl ? 'right' : 'left', lineBreak: false }); }
  doc.end();
  return done;
}
