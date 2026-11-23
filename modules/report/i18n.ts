import type { ExtractionStatus, SourceKind } from '../property-intake/types';
import type { EntryKind, ReportLang } from './types';

/**
 * Localization boundary for the protocol. Every string the report generates comes from here.
 * EN, RU, SR and HE are complete (K-018 rework: v0.3 01 §4 p.0 and 04 require EN/HE/RU/SR, HE with real RTL).
 * Wording was written by the agent; native-speaker review is still recommended before the submission.
 * Content quoted from sources (seller answers, comments, file names) is never translated here.
 */
export interface ReportStrings {
  complete: boolean;
  dir: 'ltr' | 'rtl';
  title: string;
  versionDraft: string;
  versionLine: (version: string, date: string) => string;
  disclaimer: string;
  summary: string;
  kind: Record<EntryKind, string>;
  critical: string;
  h: {
    observed: string; documented: string; claimed: string; reasoning: string; unknown: string; noIssue: string;
    specialists: string; nextTests: string; sources: string; checklist: string; questions: string; photos: string;
  };
  noIssueBound: string;
  empty: string;
  noOverview: string;
  photo: (n: number) => string;
  photoMissing: string;
  photoNoPdf: string;
  caseRef: string;
  created: string;
  generatedBy: string;
  page: (n: number, total: number) => string;
  status: Record<'not_checked' | 'ok' | 'attention' | 'not_applicable', string>;
  qStatus: Record<'open' | 'answered' | 'no_answer', string>;
  sellerSaid: string;
  translation: string;
  character: { done: string; caution: string; empty: string };
  lines: {
    coverage: (c: number, t: number) => string;
    criticalOpen: (n: number) => string;
    issues: (n: number) => string;
    noIssue: (n: number) => string;
    couldnt: (n: number) => string;
    contradictions: (n: number) => string;
    openQuestions: (n: number) => string;
    specialist: string;
  };
  entry: {
    issueSeen: (comment: string) => string;
    criticalNotChecked: string;
    couldntCheck: (comment: string) => string;
    contradiction: string;
    missing: string;
    unanswered: string;
    noAnswer: string;
    noIssue: (comment: string) => string;
    visit: (date: string, photos: number) => string;
  };
  /** K-018 rework: all remaining generated words (tables, facts, sources, AI markers, specialists). */
  th: { item: string; status: string; note: string; question: string };
  snapshot: string;
  propertyAria: string;
  photosCount: (n: number) => string;
  footerTag: string;
  subject: string;
  kb: string;
  m2: string;
  typeWord: { house: string; apartment: string; other: string };
  fact: { area: string; plot: string; storeys: string; floor: string; floorValue: (unit: unknown, total: unknown) => string; year: string; heating: string };
  src: { visit: string; sellerAnswer: string; ai: (ids: string) => string; aiNone: string };
  ai: { risk: (t: string) => string; check: (t: string) => string; notObserved: string; question: string };
  generatorKind: { deterministic: string; ai: string };
  sourceKind: Record<SourceKind, string>;
  extraction: Record<ExtractionStatus, string>;
  specialist: Record<string, string>;
  nextTest: Record<string, string>;
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
/** Slavic plural: 1 / 2–4 / 5+ (21 → one, 22 → few, 11–14 → many). */
const slav = (n: number, one: string, few: string, many: string) => {
  const a = n % 10, b = n % 100;
  return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many;
};

const EN: ReportStrings = {
  complete: true,
  dir: 'ltr',
  title: 'Inspection protocol',
  versionDraft: 'Draft — not saved as a version',
  versionLine: (v, d) => `${v} · ${d}`,
  disclaimer: 'Prepared by a digital assistant from the materials and notes listed below. This is a preliminary digital assessment, not a certified engineering inspection, legal opinion, valuation or guarantee. Anything not listed was not checked.',
  summary: 'Summary',
  kind: {
    observed: 'Observed', documented: 'Documented', claimed: 'Claimed', inferred: 'Inferred', unknown: 'Unknown',
    not_checked: 'Not checked', couldnt_check: "Couldn't check", no_issue: 'No issue seen',
  },
  critical: 'Check first',
  h: {
    observed: 'Observed on site', documented: 'From documents', claimed: 'Claimed by seller or listing',
    reasoning: 'Reasoning (not seen directly)', unknown: 'Still unknown — by importance',
    noIssue: 'No issue seen — visual only, at the time of the visit', specialists: 'Specialists to consider',
    nextTests: 'Next tests', sources: 'Sources', checklist: 'Appendix A — Full checklist',
    questions: 'Appendix B — Questions to the seller', photos: 'Appendix C — Photos',
  },
  noIssueBound: 'Visual only, at the time of the visit. Hidden conditions are not covered.',
  empty: 'Nothing recorded.',
  noOverview: 'No preliminary analysis was made for this case.',
  photo: (n) => `Photo ${n}`,
  photoMissing: 'Photo not available from storage at report time.',
  photoNoPdf: 'This image format cannot be placed in the PDF. It is shown in the HTML report.',
  caseRef: 'Case',
  created: 'Report created',
  generatedBy: 'Preliminary analysis',
  page: (n, t) => `Page ${n} of ${t}`,
  status: { not_checked: 'Not checked', ok: 'No issue seen', attention: 'Issue seen', not_applicable: "Couldn't check" },
  qStatus: { open: 'No answer yet', answered: 'Answered (claim)', no_answer: 'Seller did not answer' },
  sellerSaid: 'Seller said',
  translation: 'Translation',
  character: { done: "Visit complete. Here's what we know — and what we still don't.", caution: "Some important things are still unchecked. Here's what we know so far.", empty: 'Nothing was checked yet. This protocol only lists the materials.' },
  lines: {
    coverage: (c, t) => `${c} of ${t} checklist items were checked.`,
    criticalOpen: (n) => `${plural(n, '"check first" item was', '"check first" items were')} not checked. Nothing can be said about them.`,
    issues: (n) => `${plural(n, 'issue was', 'issues were')} seen. Their causes are not established here.`,
    noIssue: (n) => `${plural(n, 'item showed', 'items showed')} no issue at the time of the visit (visual only).`,
    couldnt: (n) => `${plural(n, 'item', 'items')} could not be checked.`,
    contradictions: (n) => `${plural(n, 'fact conflicts', 'facts conflict')} between sources.`,
    openQuestions: (n) => `${plural(n, 'question to the seller is', 'questions to the seller are')} still without an answer.`,
    specialist: 'A qualified specialist should check before any decision.',
  },
  entry: {
    issueSeen: (c) => (c ? `Issue seen — ${c}` : 'Issue seen — no note recorded.'),
    criticalNotChecked: 'Critical item not checked',
    couldntCheck: (c) => (c ? `Couldn't check — ${c}` : "Couldn't check."),
    contradiction: 'Sources disagree',
    missing: 'Not stated in any source',
    unanswered: 'Seller has not answered yet',
    noAnswer: 'Seller did not answer',
    noIssue: (c) => (c ? `No issue seen — ${c}` : 'No issue seen.'),
    visit: (d, p) => `Visit notes${p ? ` and ${plural(p, 'photo', 'photos')}` : ''} — ${d}`,
  },
  th: { item: 'Item', status: 'Status', note: 'Note', question: 'Question' },
  snapshot: 'snapshot',
  propertyAria: 'Property',
  photosCount: (n) => `photos: ${n}`,
  footerTag: 'preliminary digital assessment',
  subject: 'Preliminary digital assessment',
  kb: 'KB',
  m2: 'm²',
  typeWord: { house: 'house', apartment: 'apartment', other: 'property' },
  fact: { area: 'Area (as used for the checklist)', plot: 'Plot', storeys: 'Storeys', floor: 'Floor', floorValue: (u, b) => `${u} of ${b}`, year: 'Year built (claimed)', heating: 'Heating (claimed)' },
  src: { visit: 'visit', sellerAnswer: 'seller answer', ai: (ids) => `AI analysis · ${ids}`, aiNone: 'AI analysis · no source quote' },
  ai: { risk: (t) => `Possible risk (AI): ${t}`, check: (t) => `Suggested check (AI): ${t}`, notObserved: 'Not observed; to be checked.', question: 'Suggested question (AI), not asked yet.' },
  generatorKind: { deterministic: 'deterministic', ai: 'ai' },
  sourceKind: { listing_text: 'listing text', structured: 'structured', seller_statement: 'seller statement', official_record: 'official record', url: 'url', document: 'document' },
  extraction: { extracted: 'extracted', partial: 'partial', unsupported: 'unsupported', empty: 'empty' },
  specialist: {
    roof: 'Roofer or building surveyor (roof covering, gutters, attic)',
    foundation: 'Structural engineer (foundation, cracks, basement moisture)',
    walls: 'Structural engineer or building surveyor (walls and facade)',
    stairs: 'Structural engineer (floor slab, stairs)',
    interior: 'Building surveyor with a moisture meter',
    envelope: 'Building surveyor (windows, doors, seals)',
    heating: 'Heating engineer (registered for gas work where gas is used)',
    water: 'Plumber (supply pipes, leaks)',
    sewage: 'Plumber or drainage specialist (drains, septic tank)',
    electrical: 'Licensed electrician',
    common: 'Building manager (shared parts, repair plans)',
    site: 'Licensed surveyor (plot boundaries, drainage)',
    documents: 'Lawyer or notary (registration, permits)',
  },
  nextTest: {
    roof: 'Roof check by a specialist from a safe position; ask for roof repair invoices.',
    foundation: 'Moisture readings at the base of walls and in the basement.',
    walls: 'Measure and photograph cracks again later to see if they change.',
    stairs: 'Specialist check of the floor slab where cracks or sagging were noted.',
    interior: 'Moisture readings on the marked spots.',
    envelope: 'Check window seals and condensation in cold weather.',
    heating: 'Ask for the latest boiler service and flue check record.',
    water: 'Pressure and leak check of the supply pipes.',
    sewage: 'Drain check; for a septic tank, ask for the emptying and permit records.',
    electrical: 'Electrical installation test with a written report.',
    common: 'Ask the building manager for minutes, repair fund and planned works.',
    site: 'Compare the plot boundaries on site with the cadastre plan.',
    documents: 'Compare the listing facts with the register extract and permits.',
  },
};

const RU: ReportStrings = {
  complete: true,
  dir: 'ltr',
  title: 'Протокол осмотра',
  versionDraft: 'Черновик — не сохранён как версия',
  versionLine: (v, d) => `${v} · ${d}`,
  disclaimer: 'Подготовлено цифровым помощником по материалам и заметкам, перечисленным ниже. Это предварительная цифровая оценка, а не сертифицированная инженерная экспертиза, юридическое заключение, оценка стоимости или гарантия. Всё, что не перечислено, не проверялось.',
  summary: 'Итог',
  kind: {
    observed: 'Увидено', documented: 'По документам', claimed: 'Со слов', inferred: 'Вывод', unknown: 'Неизвестно',
    not_checked: 'Не проверено', couldnt_check: 'Не удалось проверить', no_issue: 'Замечаний нет',
  },
  critical: 'Проверить в первую очередь',
  h: {
    observed: 'Увидено на месте', documented: 'По документам', claimed: 'Со слов продавца или объявления',
    reasoning: 'Рассуждения (не видно напрямую)', unknown: 'Пока неизвестно — по важности',
    noIssue: 'Замечаний нет — только визуально, на момент осмотра', specialists: 'К каким специалистам обратиться',
    nextTests: 'Следующие проверки', sources: 'Источники', checklist: 'Приложение A — Полный чек-лист',
    questions: 'Приложение B — Вопросы продавцу', photos: 'Приложение C — Фотографии',
  },
  noIssueBound: 'Только визуально, на момент осмотра. Скрытые дефекты не охвачены.',
  empty: 'Ничего не записано.',
  noOverview: 'Предварительный анализ для этого объекта не делался.',
  photo: (n) => `Фото ${n}`,
  photoMissing: 'Фото недоступно в хранилище на момент создания протокола.',
  photoNoPdf: 'Этот формат изображения нельзя поместить в PDF. Фото показано в HTML-протоколе.',
  caseRef: 'Объект',
  created: 'Протокол создан',
  generatedBy: 'Предварительный анализ',
  page: (n, t) => `Страница ${n} из ${t}`,
  status: { not_checked: 'Не проверено', ok: 'Замечаний нет', attention: 'Есть замечание', not_applicable: 'Не удалось проверить' },
  qStatus: { open: 'Ответа пока нет', answered: 'Есть ответ (со слов)', no_answer: 'Продавец не ответил' },
  sellerSaid: 'Продавец сказал',
  translation: 'Перевод',
  character: { done: 'Осмотр завершён. Вот что мы знаем — и чего пока не знаем.', caution: 'Кое-что важное ещё не проверено. Вот что известно на сейчас.', empty: 'Пока ничего не проверено. В протоколе только материалы.' },
  lines: {
    coverage: (c, t) => `Проверено пунктов чек-листа: ${c} из ${t}.`,
    criticalOpen: (n) => `${n} ${slav(n, 'пункт', 'пункта', 'пунктов')} «проверить в первую очередь» не ${n % 10 === 1 && n % 100 !== 11 ? 'проверен' : 'проверены'}. О них ничего нельзя сказать.`,
    issues: (n) => `Замечаний: ${n}. Их причины здесь не устанавливаются.`,
    noIssue: (n) => `Без замечаний на момент осмотра (только визуально): ${n} ${slav(n, 'пункт', 'пункта', 'пунктов')}.`,
    couldnt: (n) => `Не удалось проверить: ${n} ${slav(n, 'пункт', 'пункта', 'пунктов')}.`,
    contradictions: (n) => `Противоречий между источниками: ${n}.`,
    openQuestions: (n) => `Вопросов продавцу без ответа: ${n}.`,
    specialist: 'До любого решения объект должен проверить квалифицированный специалист.',
  },
  entry: {
    issueSeen: (c) => (c ? `Есть замечание — ${c}` : 'Есть замечание — без заметки.'),
    criticalNotChecked: 'Важный пункт не проверен',
    couldntCheck: (c) => (c ? `Не удалось проверить — ${c}` : 'Не удалось проверить.'),
    contradiction: 'Источники расходятся',
    missing: 'Не указано ни в одном источнике',
    unanswered: 'Продавец ещё не ответил',
    noAnswer: 'Продавец не ответил',
    noIssue: (c) => (c ? `Замечаний нет — ${c}` : 'Замечаний нет.'),
    visit: (d, p) => `Заметки осмотра${p ? ` и ${p} ${slav(p, 'фото', 'фото', 'фото')}` : ''} — ${d}`,
  },
  th: { item: 'Пункт', status: 'Статус', note: 'Заметка', question: 'Вопрос' },
  snapshot: 'снимок',
  propertyAria: 'Объект',
  photosCount: (n) => `фото: ${n}`,
  footerTag: 'предварительная цифровая оценка',
  subject: 'Предварительная цифровая оценка',
  kb: 'КБ',
  m2: 'м²',
  typeWord: { house: 'дом', apartment: 'квартира', other: 'объект' },
  fact: { area: 'Площадь (для чек-листа)', plot: 'Участок', storeys: 'Этажей', floor: 'Этаж', floorValue: (u, b) => `${u} из ${b}`, year: 'Год постройки (со слов)', heating: 'Отопление (со слов)' },
  src: { visit: 'осмотр', sellerAnswer: 'ответ продавца', ai: (ids) => `анализ ИИ · ${ids}`, aiNone: 'анализ ИИ · без цитаты из источника' },
  ai: { risk: (t) => `Возможный риск (ИИ): ${t}`, check: (t) => `Предложенная проверка (ИИ): ${t}`, notObserved: 'Не наблюдалось; нужно проверить.', question: 'Предложенный вопрос (ИИ), ещё не задан.' },
  generatorKind: { deterministic: 'по правилам', ai: 'ИИ' },
  sourceKind: { listing_text: 'текст объявления', structured: 'поля объявления', seller_statement: 'слова продавца', official_record: 'официальный документ', url: 'ссылка', document: 'документ' },
  extraction: { extracted: 'обработано', partial: 'частично', unsupported: 'не поддерживается', empty: 'пусто' },
  specialist: {
    roof: 'Кровельщик или строительный эксперт (кровля, водостоки, чердак)',
    foundation: 'Инженер-конструктор (фундамент, трещины, сырость в подвале)',
    walls: 'Инженер-конструктор или строительный эксперт (стены и фасад)',
    stairs: 'Инженер-конструктор (перекрытие, лестница)',
    interior: 'Строительный эксперт с влагомером',
    envelope: 'Строительный эксперт (окна, двери, уплотнения)',
    heating: 'Специалист по отоплению (с допуском к газовым работам, если есть газ)',
    water: 'Сантехник (трубы водоснабжения, протечки)',
    sewage: 'Сантехник или специалист по канализации (сливы, септик)',
    electrical: 'Электрик с лицензией',
    common: 'Управляющий домом (общие части, планы ремонта)',
    site: 'Лицензированный геодезист (границы участка, водоотвод)',
    documents: 'Юрист или нотариус (регистрация, разрешения)',
  },
  nextTest: {
    roof: 'Осмотр крыши специалистом с безопасного места; попросите счета за ремонт крыши.',
    foundation: 'Замеры влажности у основания стен и в подвале.',
    walls: 'Позже снова измерьте и сфотографируйте трещины, чтобы увидеть, меняются ли они.',
    stairs: 'Проверка перекрытия специалистом там, где отмечены трещины или прогиб.',
    interior: 'Замеры влажности в отмеченных местах.',
    envelope: 'Проверьте уплотнения окон и конденсат в холодную погоду.',
    heating: 'Попросите последний акт обслуживания котла и проверки дымохода.',
    water: 'Проверка давления и протечек в трубах водоснабжения.',
    sewage: 'Проверка слива; для септика попросите записи об откачке и разрешение.',
    electrical: 'Проверка электроустановки с письменным заключением.',
    common: 'Попросите у управляющего протоколы собраний, данные о фонде ремонта и плановых работах.',
    site: 'Сравните границы участка на месте с кадастровым планом.',
    documents: 'Сравните факты из объявления с выпиской из реестра и разрешениями.',
  },
};

const SR: ReportStrings = {
  complete: true,
  dir: 'ltr',
  title: 'Zapisnik pregleda',
  versionDraft: 'Nacrt — nije sačuvan kao verzija',
  versionLine: (v, d) => `${v} · ${d}`,
  disclaimer: 'Pripremio digitalni pomoćnik na osnovu materijala i beležaka navedenih ispod. Ovo je preliminarna digitalna procena, a ne sertifikovani inženjerski pregled, pravno mišljenje, procena vrednosti ili garancija. Ono što nije navedeno nije provereno.',
  summary: 'Rezime',
  kind: {
    observed: 'Viđeno', documented: 'Iz dokumenata', claimed: 'Prema navodima', inferred: 'Zaključak', unknown: 'Nepoznato',
    not_checked: 'Nije provereno', couldnt_check: 'Nije moguće proveriti', no_issue: 'Bez primedbi',
  },
  critical: 'Proveriti prvo',
  h: {
    observed: 'Viđeno na licu mesta', documented: 'Iz dokumenata', claimed: 'Prema prodavcu ili oglasu',
    reasoning: 'Zaključivanje (nije viđeno direktno)', unknown: 'Još nepoznato — po važnosti',
    noIssue: 'Bez primedbi — samo vizuelno, u trenutku pregleda', specialists: 'Stručnjaci koje treba uključiti',
    nextTests: 'Sledeće provere', sources: 'Izvori', checklist: 'Prilog A — Cela kontrolna lista',
    questions: 'Prilog B — Pitanja za prodavca', photos: 'Prilog C — Fotografije',
  },
  noIssueBound: 'Samo vizuelno, u trenutku pregleda. Skriveni nedostaci nisu obuhvaćeni.',
  empty: 'Ništa nije zabeleženo.',
  noOverview: 'Za ovu nekretninu nije rađena preliminarna analiza.',
  photo: (n) => `Fotografija ${n}`,
  photoMissing: 'Fotografija nije bila dostupna u skladištu u trenutku izrade zapisnika.',
  photoNoPdf: 'Ovaj format slike ne može da se stavi u PDF. Prikazan je u HTML zapisniku.',
  caseRef: 'Slučaj',
  created: 'Zapisnik napravljen',
  generatedBy: 'Preliminarna analiza',
  page: (n, t) => `Strana ${n} od ${t}`,
  status: { not_checked: 'Nije provereno', ok: 'Bez primedbi', attention: 'Primedba', not_applicable: 'Nije moguće proveriti' },
  qStatus: { open: 'Još nema odgovora', answered: 'Ima odgovor (navod)', no_answer: 'Prodavac nije odgovorio' },
  sellerSaid: 'Prodavac je rekao',
  translation: 'Prevod',
  character: { done: 'Pregled je završen. Evo šta znamo — i šta još ne znamo.', caution: 'Neke važne stvari još nisu proverene. Evo šta je poznato do sada.', empty: 'Još ništa nije provereno. Zapisnik navodi samo materijale.' },
  lines: {
    coverage: (c, t) => `Provereno stavki kontrolne liste: ${c} od ${t}.`,
    criticalOpen: (n) => `Stavke „proveriti prvo“ koje nisu proverene: ${n}. O njima ne može ništa da se kaže.`,
    issues: (n) => `Primedbi: ${n}. Njihovi uzroci ovde nisu utvrđeni.`,
    noIssue: (n) => `Bez primedbi u trenutku pregleda (samo vizuelno): ${n} ${slav(n, 'stavka', 'stavke', 'stavki')}.`,
    couldnt: (n) => `Nije moguće proveriti: ${n} ${slav(n, 'stavka', 'stavke', 'stavki')}.`,
    contradictions: (n) => `Protivrečnih podataka između izvora: ${n}.`,
    openQuestions: (n) => `Pitanja za prodavca bez odgovora: ${n}.`,
    specialist: 'Pre bilo kakve odluke treba da proveri kvalifikovani stručnjak.',
  },
  entry: {
    issueSeen: (c) => (c ? `Primedba — ${c}` : 'Primedba — bez beleške.'),
    criticalNotChecked: 'Važna stavka nije proverena',
    couldntCheck: (c) => (c ? `Nije moguće proveriti — ${c}` : 'Nije moguće proveriti.'),
    contradiction: 'Izvori se ne slažu',
    missing: 'Nije navedeno ni u jednom izvoru',
    unanswered: 'Prodavac još nije odgovorio',
    noAnswer: 'Prodavac nije odgovorio',
    noIssue: (c) => (c ? `Bez primedbi — ${c}` : 'Bez primedbi.'),
    visit: (d, p) => `Beleške sa pregleda${p ? ` i fotografije: ${p}` : ''} — ${d}`,
  },
  th: { item: 'Stavka', status: 'Status', note: 'Beleška', question: 'Pitanje' },
  snapshot: 'snimak',
  propertyAria: 'Nekretnina',
  photosCount: (n) => `fotografije: ${n}`,
  footerTag: 'preliminarna digitalna procena',
  subject: 'Preliminarna digitalna procena',
  kb: 'KB',
  m2: 'm²',
  typeWord: { house: 'kuća', apartment: 'stan', other: 'nekretnina' },
  fact: { area: 'Površina (za kontrolnu listu)', plot: 'Plac', storeys: 'Spratova', floor: 'Sprat', floorValue: (u, b) => `${u} od ${b}`, year: 'Godina gradnje (navod)', heating: 'Grejanje (navod)' },
  src: { visit: 'pregled', sellerAnswer: 'odgovor prodavca', ai: (ids) => `AI analiza · ${ids}`, aiNone: 'AI analiza · bez citata iz izvora' },
  ai: { risk: (t) => `Mogući rizik (AI): ${t}`, check: (t) => `Predložena provera (AI): ${t}`, notObserved: 'Nije uočeno; treba proveriti.', question: 'Predloženo pitanje (AI), još nije postavljeno.' },
  generatorKind: { deterministic: 'po pravilima', ai: 'AI' },
  sourceKind: { listing_text: 'tekst oglasa', structured: 'polja oglasa', seller_statement: 'reči prodavca', official_record: 'zvaničan dokument', url: 'link', document: 'dokument' },
  extraction: { extracted: 'obrađeno', partial: 'delimično', unsupported: 'nije podržano', empty: 'prazno' },
  specialist: {
    roof: 'Krovopokrivač ili građevinski veštak (krovni pokrivač, oluci, tavan)',
    foundation: 'Statičar (temelj, pukotine, vlaga u podrumu)',
    walls: 'Statičar ili građevinski veštak (zidovi i fasada)',
    stairs: 'Statičar (međuspratna konstrukcija, stepenice)',
    interior: 'Građevinski veštak sa meračem vlage',
    envelope: 'Građevinski veštak (prozori, vrata, zaptivke)',
    heating: 'Serviser grejanja (ovlašćen za gasne radove gde ima gasa)',
    water: 'Vodoinstalater (dovodne cevi, curenje)',
    sewage: 'Vodoinstalater ili stručnjak za kanalizaciju (odvodi, septička jama)',
    electrical: 'Licencirani električar',
    common: 'Upravnik zgrade (zajednički delovi, planovi popravki)',
    site: 'Licencirani geometar (granice placa, odvod vode)',
    documents: 'Advokat ili javni beležnik (upis, dozvole)',
  },
  nextTest: {
    roof: 'Pregled krova od strane stručnjaka sa bezbednog mesta; tražite račune za popravke krova.',
    foundation: 'Merenje vlage pri dnu zidova i u podrumu.',
    walls: 'Kasnije ponovo izmerite i slikajte pukotine da vidite da li se menjaju.',
    stairs: 'Stručna provera međuspratne konstrukcije gde su uočene pukotine ili ulegnuća.',
    interior: 'Merenje vlage na označenim mestima.',
    envelope: 'Proverite zaptivke prozora i kondenzaciju po hladnom vremenu.',
    heating: 'Tražite poslednji zapisnik o servisu kotla i proveri dimnjaka.',
    water: 'Provera pritiska i curenja na dovodnim cevima.',
    sewage: 'Provera odvoda; za septičku jamu tražite zapise o pražnjenju i dozvolu.',
    electrical: 'Ispitivanje električne instalacije sa pisanim izveštajem.',
    common: 'Tražite od upravnika zapisnike, stanje fonda za održavanje i planirane radove.',
    site: 'Uporedite granice placa na licu mesta sa katastarskim planom.',
    documents: 'Uporedite podatke iz oglasa sa listom nepokretnosti i dozvolama.',
  },
};

const HE: ReportStrings = {
  complete: true,
  dir: 'rtl',
  title: 'פרוטוקול בדיקה',
  versionDraft: 'טיוטה — לא נשמרה כגרסה',
  versionLine: (v, d) => `${v} · ${d}`,
  disclaimer: 'הוכן על ידי עוזר דיגיטלי מתוך החומרים וההערות המפורטים למטה. זוהי הערכה דיגיטלית מקדימה, ולא בדיקה הנדסית מוסמכת, חוות דעת משפטית, הערכת שווי או אחריות. כל מה שאינו מפורט לא נבדק.',
  summary: 'סיכום',
  kind: {
    observed: 'נצפה', documented: 'ממסמך', claimed: 'נטען', inferred: 'הוסק', unknown: 'לא ידוע',
    not_checked: 'לא נבדק', couldnt_check: 'לא ניתן לבדוק', no_issue: 'לא נראתה בעיה',
  },
  critical: 'לבדוק קודם',
  h: {
    observed: 'נצפה במקום', documented: 'ממסמכים', claimed: 'לפי המוכר או המודעה',
    reasoning: 'הסקה (לא נצפה ישירות)', unknown: 'עדיין לא ידוע — לפי חשיבות',
    noIssue: 'לא נראתה בעיה — חזותית בלבד, בזמן הביקור', specialists: 'אנשי מקצוע לשקול',
    nextTests: 'הבדיקות הבאות', sources: 'מקורות', checklist: 'נספח א — רשימת הבדיקה המלאה',
    questions: 'נספח ב — שאלות למוכר', photos: 'נספח ג — תמונות',
  },
  noIssueBound: 'חזותית בלבד, בזמן הביקור. מצבים נסתרים אינם מכוסים.',
  empty: 'לא נרשם דבר.',
  noOverview: 'לא בוצע ניתוח מקדים לתיק הזה.',
  photo: (n) => `תמונה ${n}`,
  photoMissing: 'התמונה לא הייתה זמינה באחסון בזמן הכנת הדוח.',
  photoNoPdf: 'לא ניתן לשלב את פורמט התמונה הזה ב־PDF. היא מוצגת בדוח ה־HTML.',
  caseRef: 'תיק',
  created: 'הדוח נוצר',
  generatedBy: 'ניתוח מקדים',
  page: (n, t) => `עמוד ${n} מתוך ${t}`,
  status: { not_checked: 'לא נבדק', ok: 'לא נראתה בעיה', attention: 'נראתה בעיה', not_applicable: 'לא ניתן לבדוק' },
  qStatus: { open: 'אין תשובה עדיין', answered: 'נענתה (טענה)', no_answer: 'המוכר לא ענה' },
  sellerSaid: 'המוכר אמר',
  translation: 'תרגום',
  character: { done: 'הביקור הסתיים. הנה מה שאנחנו יודעים — ומה שעדיין לא.', caution: 'כמה דברים חשובים עדיין לא נבדקו. הנה מה שידוע עד עכשיו.', empty: 'עדיין לא נבדק דבר. הפרוטוקול מפרט רק את החומרים.' },
  lines: {
    coverage: (c, t) => `נבדקו ${c} מתוך ${t} פריטים ברשימת הבדיקה.`,
    criticalOpen: (n) => (n === 1 ? 'פריט אחד מסוג „לבדוק קודם” לא נבדק. אי אפשר לומר עליו דבר.' : `${n} פריטים מסוג „לבדוק קודם” לא נבדקו. אי אפשר לומר עליהם דבר.`),
    issues: (n) => (n === 1 ? 'נראתה בעיה אחת. הסיבה שלה לא נקבעה כאן.' : `נראו ${n} בעיות. הסיבות שלהן לא נקבעו כאן.`),
    noIssue: (n) => (n === 1 ? 'בפריט אחד לא נראתה בעיה בזמן הביקור (חזותית בלבד).' : `ב־${n} פריטים לא נראתה בעיה בזמן הביקור (חזותית בלבד).`),
    couldnt: (n) => (n === 1 ? 'פריט אחד לא ניתן היה לבדוק.' : `${n} פריטים לא ניתן היה לבדוק.`),
    contradictions: (n) => (n === 1 ? 'עובדה אחת סותרת בין המקורות.' : `${n} עובדות סותרות בין המקורות.`),
    openQuestions: (n) => (n === 1 ? 'שאלה אחת למוכר עדיין בלי תשובה.' : `${n} שאלות למוכר עדיין בלי תשובה.`),
    specialist: 'לפני כל החלטה כדאי שאיש מקצוע מוסמך יבדוק.',
  },
  entry: {
    issueSeen: (c) => (c ? `נראתה בעיה — ${c}` : 'נראתה בעיה — לא נרשמה הערה.'),
    criticalNotChecked: 'פריט חשוב לא נבדק',
    couldntCheck: (c) => (c ? `לא ניתן לבדוק — ${c}` : 'לא ניתן לבדוק.'),
    contradiction: 'המקורות אינם מסכימים',
    missing: 'לא צוין באף מקור',
    unanswered: 'המוכר עדיין לא ענה',
    noAnswer: 'המוכר לא ענה',
    noIssue: (c) => (c ? `לא נראתה בעיה — ${c}` : 'לא נראתה בעיה.'),
    visit: (d, p) => `הערות הביקור${p ? (p === 1 ? ' ותמונה אחת' : ` ו־${p} תמונות`) : ''} — ${d}`,
  },
  th: { item: 'פריט', status: 'מצב', note: 'הערה', question: 'שאלה' },
  snapshot: 'תמונת מצב',
  propertyAria: 'הנכס',
  photosCount: (n) => `תמונות: ${n}`,
  footerTag: 'הערכה דיגיטלית מקדימה',
  subject: 'הערכה דיגיטלית מקדימה',
  kb: 'ק״ב',
  m2: 'מ״ר',
  typeWord: { house: 'בית', apartment: 'דירה', other: 'נכס' },
  fact: { area: 'שטח (כפי ששימש לרשימת הבדיקה)', plot: 'מגרש', storeys: 'קומות', floor: 'קומה', floorValue: (u, b) => `${u} מתוך ${b}`, year: 'שנת בנייה (נטען)', heating: 'חימום (נטען)' },
  src: { visit: 'ביקור', sellerAnswer: 'תשובת המוכר', ai: (ids) => `ניתוח AI · ${ids}`, aiNone: 'ניתוח AI · בלי ציטוט ממקור' },
  ai: { risk: (t) => `סיכון אפשרי (AI): ${t}`, check: (t) => `בדיקה מוצעת (AI): ${t}`, notObserved: 'לא נצפה; יש לבדוק.', question: 'שאלה מוצעת (AI), עדיין לא נשאלה.' },
  generatorKind: { deterministic: 'לפי כללים', ai: 'AI' },
  sourceKind: { listing_text: 'טקסט מודעה', structured: 'שדות מודעה', seller_statement: 'דברי המוכר', official_record: 'מסמך רשמי', url: 'קישור', document: 'מסמך' },
  extraction: { extracted: 'עובד', partial: 'חלקית', unsupported: 'לא נתמך', empty: 'ריק' },
  specialist: {
    roof: 'גגן או שמאי/מפקח בנייה (כיסוי הגג, מרזבים, עליית גג)',
    foundation: 'מהנדס קונסטרוקציה (יסודות, סדקים, רטיבות במרתף)',
    walls: 'מהנדס קונסטרוקציה או מפקח בנייה (קירות וחזית)',
    stairs: 'מהנדס קונסטרוקציה (תקרה בין קומות, מדרגות)',
    interior: 'מפקח בנייה עם מד לחות',
    envelope: 'מפקח בנייה (חלונות, דלתות, אטמים)',
    heating: 'טכנאי חימום (מורשה לעבודות גז במקום שיש גז)',
    water: 'שרברב (צנרת אספקה, נזילות)',
    sewage: 'שרברב או מומחה ביוב (ניקוזים, בור ספיגה)',
    electrical: 'חשמלאי מורשה',
    common: 'מנהל הבניין (חלקים משותפים, תוכניות תיקון)',
    site: 'מודד מוסמך (גבולות המגרש, ניקוז)',
    documents: 'עורך דין או נוטריון (רישום, היתרים)',
  },
  nextTest: {
    roof: 'בדיקת גג על ידי איש מקצוע ממקום בטוח; בקשו חשבוניות על תיקוני גג.',
    foundation: 'מדידות לחות בבסיס הקירות ובמרתף.',
    walls: 'מדדו וצלמו שוב את הסדקים בהמשך, כדי לראות אם הם משתנים.',
    stairs: 'בדיקה מקצועית של התקרה במקומות שבהם נרשמו סדקים או שקיעה.',
    interior: 'מדידות לחות במקומות שסומנו.',
    envelope: 'בדקו את אטמי החלונות ואת העיבוי במזג אוויר קר.',
    heating: 'בקשו את רישום השירות האחרון של הדוד ואת בדיקת הארובה.',
    water: 'בדיקת לחץ ונזילות בצנרת האספקה.',
    sewage: 'בדיקת ניקוז; לבור ספיגה בקשו רישומי ריקון והיתר.',
    electrical: 'בדיקת מתקן החשמל עם דוח בכתב.',
    common: 'בקשו ממנהל הבניין פרוטוקולים, מצב קרן התיקונים ועבודות מתוכננות.',
    site: 'השוו את גבולות המגרש בשטח לתוכנית הקדסטר.',
    documents: 'השוו את עובדות המודעה לנסח הרישום ולהיתרים.',
  },
};

const ALL: Record<ReportLang, ReportStrings> = { en: EN, ru: RU, sr: SR, he: HE };

export function reportStrings(lang: ReportLang): ReportStrings {
  return ALL[lang] ?? EN;
}

export const REPORT_LANGS: ReportLang[] = ['en', 'ru', 'sr', 'he'];
/** HE uses the RTL layout of pdf.ts (own line wrapping and bidi run ordering, see bidi.ts). */
export const PDF_LANGS: ReportLang[] = ['en', 'ru', 'sr', 'he'];
