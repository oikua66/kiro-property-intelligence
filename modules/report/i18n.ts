import type { EntryKind, ReportLang } from './types';

/**
 * Localization boundary for the protocol. Every string the report generates comes from here.
 * English is complete and tested. RU / SR / HE carry headings only (marked incomplete, need native review);
 * anything missing falls back to English. Content quoted from sources is never translated here.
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
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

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
};

/** Headings only; native-speaker review pending. Body sentences fall back to English. */
type PartialStrings = Partial<Omit<ReportStrings, 'h'>> & { h: Partial<ReportStrings['h']> };
const PARTIAL: Record<Exclude<ReportLang, 'en'>, PartialStrings> = {
  ru: {
    title: 'Протокол осмотра',
    h: { observed: 'Увидено на месте', documented: 'По документам', claimed: 'Со слов продавца или объявления', reasoning: 'Рассуждения (не видно напрямую)', unknown: 'Пока неизвестно — по важности', noIssue: 'Замечаний нет — только визуально, на момент осмотра', specialists: 'К каким специалистам обратиться', nextTests: 'Следующие проверки', sources: 'Источники' },
  },
  sr: {
    title: 'Zapisnik pregleda',
    h: { observed: 'Viđeno na licu mesta', documented: 'Iz dokumenata', claimed: 'Prema prodavcu ili oglasu', reasoning: 'Zaključivanje (nije viđeno direktno)', unknown: 'Još nepoznato — po važnosti', noIssue: 'Bez primedbi — samo vizuelno, u trenutku pregleda', specialists: 'Stručnjaci koje treba uključiti', nextTests: 'Sledeće provere', sources: 'Izvori' },
  },
  he: {
    dir: 'rtl',
    title: 'פרוטוקול בדיקה',
    h: { observed: 'נצפה במקום', documented: 'ממסמכים', claimed: 'לפי המוכר או המודעה', reasoning: 'הסקה (לא נצפה ישירות)', unknown: 'עדיין לא ידוע — לפי חשיבות', noIssue: 'לא נצפתה בעיה — חזותית בלבד, בזמן הביקור', specialists: 'אנשי מקצוע לשקול', nextTests: 'בדיקות הבאות', sources: 'מקורות' },
  },
};

export function reportStrings(lang: ReportLang): ReportStrings {
  if (lang === 'en') return EN;
  const p = PARTIAL[lang];
  return { ...EN, ...p, complete: false, dir: p.dir ?? 'ltr', h: { ...EN.h, ...p.h } };
}

export const REPORT_LANGS: ReportLang[] = ['en', 'ru', 'sr', 'he'];
export const PDF_LANGS: ReportLang[] = ['en']; // others need tested templates and (for HE) bidi shaping first
