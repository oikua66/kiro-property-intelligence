import { createHash } from 'node:crypto';
import { ELEMENTS } from '../inspection-case/checklist-rules';
import type { CaseAggregate, CaseChecklistItem, Lang } from '../inspection-case/types';
import type { SellerQuestionView } from '../inspection-case/questions/types';
import type { FreeOverview } from '../property-intake/types';
import { OverviewLocalizer } from '../property-intake/overview-i18n';
import { reportStrings } from './i18n';
import { latestDraft } from './ai-draft';
import type { ReportEntry, ReportLang, ReportPhoto, ReportSnapshot } from './types';

export interface PhotoBytes { bytes: Buffer; contentType: string }
export type PhotoReader = (evidenceId: string) => Promise<PhotoBytes>;

export interface SnapshotInput {
  aggregate: CaseAggregate;
  overview: FreeOverview | null;
  questions: SellerQuestionView[];
  readPhoto?: PhotoReader | null;   // null/absent = storage not available; photos are listed without images
  lang?: ReportLang;
  now?: Date;
}

const MAX_EMBED_BYTES = 10 * 1024 * 1024;

// Specialists and next tests by checklist element: ReportStrings.specialist / nextTest (i18n.ts).

const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const day = (iso: string) => iso.slice(0, 10);

function textOf(item: CaseChecklistItem, lang: ReportLang): string {
  const m = item.titleI18n as unknown as Record<string, string> | undefined;
  return (m && (m[lang] || m.en)) || item.title;
}

/** Builds the report snapshot from real case data. Pure apart from reading photo bytes; never writes anything. */
export async function buildReportSnapshot(input: SnapshotInput): Promise<ReportSnapshot> {
  const lang: ReportLang = input.lang ?? 'en';
  const S = reportStrings(lang);
  // Overview texts are stored in English; other languages get a display translation (data stays as given).
  const Lz = lang === 'en' ? null : new OverviewLocalizer(lang);
  const st = (text: string) => (Lz ? Lz.statement(text) : text);
  // User text (comments, questions, seller answers) is data: isolated in RTL so it keeps its own direction.
  const d = (text: string) => (Lz && text ? Lz.data(text) : text);
  const now = input.now ?? new Date();
  const { aggregate: agg, overview: ov } = input;
  const c = agg.case;

  // checklist of the latest session (the visit being reported)
  const sessionId = agg.sessions.length ? agg.sessions[agg.sessions.length - 1].id : null;
  const items = agg.checklist.filter((i) => i.sessionId === sessionId);
  const criticalCodes = new Set((ov?.focusAreas ?? []).flatMap((f) => f.checklistCodes));
  const photosOf = new Map<string, string[]>();
  for (const e of agg.evidence) if (e.itemId) photosOf.set(e.itemId, [...(photosOf.get(e.itemId) ?? []), e.id]);
  const elementOrder = (el: string) => ELEMENTS[el]?.order ?? 99;
  items.sort((a, b) => elementOrder(a.element) - elementOrder(b.element) || a.code.localeCompare(b.code));
  const crit = (i: CaseChecklistItem) => criticalCodes.has(i.code);

  // ---- sections ----
  const observed: ReportEntry[] = items.filter((i) => i.status === 'attention').map((i) => ({
    kind: 'observed', critical: crit(i), title: textOf(i, lang), detail: S.entry.issueSeen(d(i.comment.trim())), source: S.src.visit, photos: photosOf.get(i.id)?.length ?? 0,
  }));
  observed.sort((a, b) => Number(b.critical) - Number(a.critical));

  const documented: ReportEntry[] = (ov?.characteristics ?? []).filter((s) => s.status === 'confirmed').map((s) => ({
    kind: 'documented', critical: false, title: st(s.text), source: [...new Set(s.citations.map((x) => x.sourceId))].join(', '),
  }));

  const claimed: ReportEntry[] = (ov?.uncertain ?? []).map((s) => ({
    kind: 'claimed', critical: false, title: st(s.text.replace(/ \(stated by the listing or seller, not verified\)$/, '')),
    source: [...new Set(s.citations.map((x) => x.sourceId))].join(', '),
  }));
  for (const q of input.questions) {
    const a = q.answers.length ? q.answers[q.answers.length - 1] : null;
    if (!a) continue;
    claimed.push({ kind: 'claimed', critical: false, title: d(q.text), detail: `${S.sellerSaid}: ${d(a.text)}`, source: S.src.sellerAnswer, lang: a.lang !== lang ? a.lang : undefined });
  }

  const reasoning: ReportEntry[] = [];
  for (const s of ov?.characteristics ?? []) if (s.status === 'inferred') reasoning.push({ kind: 'inferred', critical: false, title: st(s.text.replace(/ \(inferred\)$/, '')), source: [...new Set(s.citations.map((x) => x.sourceId))].join(', ') });
  for (const f0 of ov?.focusAreas ?? []) {
    if (f0.status !== 'inferred' && f0.status !== 'reported') continue;
    const f = Lz ? Lz.focus(f0) : f0;
    reasoning.push({ kind: 'inferred', critical: true, title: f.title, detail: f.why, source: Lz ? f.basis.map((b) => Lz.label(b)).join(', ') : f.basis.join(', ').replace(/_/g, ' ') });
  }
  // K-017: AI reasoning stays "inferred"; it is never an observation. Markers come from ReportStrings; AI text stays as produced.
  const aiSrc = (cs: Array<{ sourceId: string }>) => (cs.length ? S.src.ai([...new Set(cs.map((c) => c.sourceId))].join(', ')) : S.src.aiNone);
  for (const r of ov?.ai?.risks ?? []) reasoning.push({ kind: 'inferred', critical: false, title: S.ai.risk(r.title), detail: `${r.why} ${S.ai.notObserved}`.trim(), source: aiSrc(r.citations) });
  for (const d of ov?.ai?.directions ?? []) reasoning.push({ kind: 'inferred', critical: false, title: S.ai.check(d.title), detail: d.why || undefined, source: aiSrc(d.citations) });

  const unknown: ReportEntry[] = [];
  for (const i of items.filter((x) => x.status === 'not_checked' && crit(x))) unknown.push({ kind: 'not_checked', critical: true, title: `${S.entry.criticalNotChecked}: ${textOf(i, lang)}` });
  for (const x of ov?.contradictions ?? []) unknown.push({ kind: 'unknown', critical: true, title: `${S.entry.contradiction}: ${Lz ? Lz.contradiction(x) : x.text}` });
  for (const i of items.filter((x) => x.status === 'not_applicable')) unknown.push({ kind: 'couldnt_check', critical: crit(i), title: textOf(i, lang), detail: S.entry.couldntCheck(d(i.comment.trim())) });
  for (const m of ov?.missing ?? []) unknown.push({ kind: 'unknown', critical: false, title: Lz ? Lz.question(m.field) : m.question, detail: S.entry.missing });
  for (const q of ov?.ai?.sellerQuestions ?? []) unknown.push({ kind: 'unknown', critical: false, title: q.text, detail: `${S.ai.question}${q.why ? ` ${q.why}` : ''}`, source: aiSrc(q.citations) });
  for (const q of input.questions) {
    if (q.answers.length) continue;
    unknown.push({ kind: 'unknown', critical: false, title: d(q.text), detail: q.status === 'no_answer' ? S.entry.noAnswer : S.entry.unanswered, lang: q.lang !== lang ? q.lang : undefined });
  }
  for (const i of items.filter((x) => x.status === 'not_checked' && !crit(x))) unknown.push({ kind: 'not_checked', critical: false, title: textOf(i, lang) });

  const noIssue: ReportEntry[] = items.filter((i) => i.status === 'ok').map((i) => ({
    kind: 'no_issue', critical: false, title: textOf(i, lang), detail: S.entry.noIssue(d(i.comment.trim())), photos: photosOf.get(i.id)?.length ?? 0,
  }));

  // specialists and next tests: only for elements the data points at (issue seen, or "check first" not checked)
  const flagged = new Set<string>();
  for (const i of items) if (i.status === 'attention' || ((i.status === 'not_checked' || i.status === 'not_applicable') && crit(i))) flagged.add(i.element);
  if ((ov?.contradictions ?? []).some((x) => x.field === 'area_m2' || x.field === 'permits' || x.field === 'plot_m2')) flagged.add('documents');
  const flaggedOrdered = [...flagged].sort((a, b) => elementOrder(a) - elementOrder(b));
  const specialists = [...new Set(flaggedOrdered.map((e) => S.specialist[e]).filter(Boolean))];
  const nextTests = [...new Set(flaggedOrdered.map((e) => S.nextTest[e]).filter(Boolean))];

  const sources: ReportEntry[] = (ov?.sources ?? []).map((s) => ({
    kind: s.extraction === 'unsupported' ? 'unknown' : s.kind === 'official_record' ? 'documented' : 'claimed',
    critical: false, title: Lz ? Lz.data(s.label) : s.label, detail: `${S.sourceKind[s.kind] ?? s.kind} · ${S.extraction[s.extraction] ?? s.extraction}${s.notes.length ? ` · ${Lz ? Lz.reason(s.notes[0]) : s.notes[0]}` : ''}`, source: s.id,
  }));
  const checkedAt = items.filter((i) => i.status !== 'not_checked').map((i) => i.updatedAt).sort().pop();
  if (checkedAt) sources.push({ kind: 'observed', critical: false, title: S.entry.visit(day(checkedAt), agg.evidence.length), source: S.src.visit });

  // ---- photos (bytes read through the existing EvidenceService; never a storage URL) ----
  const itemById = new Map(items.map((i) => [i.id, i]));
  const allItems = new Map(agg.checklist.map((i) => [i.id, i]));
  const photos: ReportPhoto[] = [];
  const ev = [...agg.evidence].sort((a, b) => a.capturedAt.localeCompare(b.capturedAt) || a.id.localeCompare(b.id));
  for (const [n, e] of ev.entries()) {
    const it = (e.itemId && (itemById.get(e.itemId) ?? allItems.get(e.itemId))) || null;
    const p: ReportPhoto = {
      id: e.id, index: n + 1, itemCode: it?.code ?? null, itemTitle: it ? textOf(it, lang) : null,
      mimeType: e.mimeType ?? 'application/octet-stream', sizeBytes: e.sizeBytes ?? 0, sha256: e.sha256 ?? '', capturedAt: e.capturedAt, available: false,
    };
    if (!input.readPhoto) p.reason = S.photoMissing;
    else {
      try {
        const r = await input.readPhoto(e.id);
        if (r.bytes.length > MAX_EMBED_BYTES) p.reason = S.photoMissing;
        else if (e.sha256 && sha256Buf(r.bytes) !== e.sha256) p.reason = S.photoMissing;
        else { p.available = true; p.data = r.bytes.toString('base64'); }
      } catch { p.reason = S.photoMissing; }
    }
    photos.push(p);
  }

  // ---- property header ----
  const prof = c.profile as unknown as Record<string, unknown>;
  const rawType = String(prof.type ?? ov?.identity.propertyType ?? 'property');
  const typeWord = lang === 'en' ? rawType : (S.typeWord as Record<string, string>)[rawType] ?? S.typeWord.other;
  const location0 = ov?.identity.location ?? [prof.city, prof.country].filter(Boolean).join(', ');
  const location = Lz && location0 ? Lz.data(location0) : location0;
  const kicker = [typeWord, location].filter(Boolean).join(' · ').toUpperCase();
  const facts: Array<{ label: string; value: string }> = [];
  const fact = (label: string, v: unknown, suffix = '') => { if (v !== undefined && v !== null && v !== '') facts.push({ label, value: Lz ? Lz.data(`${v}${suffix}`) : `${v}${suffix}` }); };
  fact(S.fact.area, prof.area_m2, ` ${S.m2}`);
  fact(S.fact.plot, prof.plot_m2, ` ${S.m2}`);
  fact(S.fact.storeys, prof.type === 'house' ? prof.floors : undefined);
  if (prof.unit_floor !== undefined && prof.building_floors !== undefined) facts.push({ label: S.fact.floor, value: S.fact.floorValue(prof.unit_floor, prof.building_floors) });
  fact(S.fact.year, prof.year_built_claimed);
  if (prof.heating !== undefined && prof.heating !== null && prof.heating !== '') facts.push({ label: S.fact.heating, value: Lz ? Lz.value(String(prof.heating), 'heating') : String(prof.heating) });

  const checked = items.filter((i) => i.status !== 'not_checked').length;
  const summary = {
    checked, total: items.length,
    issues: observed.length,
    criticalOpen: items.filter((i) => i.status === 'not_checked' && crit(i)).length,
    noIssue: noIssue.length,
    couldntCheck: items.filter((i) => i.status === 'not_applicable').length,
    contradictions: ov?.contradictions.length ?? 0,
    openQuestions: input.questions.filter((q) => !q.answers.length).length,
    photos: photos.length,
    lines: [] as string[],
  };
  const L = S.lines;
  summary.lines.push(L.coverage(summary.checked, summary.total));
  if (summary.criticalOpen) summary.lines.push(L.criticalOpen(summary.criticalOpen));
  if (summary.issues) summary.lines.push(L.issues(summary.issues));
  if (summary.noIssue) summary.lines.push(L.noIssue(summary.noIssue));
  if (summary.couldntCheck) summary.lines.push(L.couldnt(summary.couldntCheck));
  if (summary.contradictions) summary.lines.push(L.contradictions(summary.contradictions));
  if (summary.openQuestions) summary.lines.push(L.openQuestions(summary.openQuestions));
  summary.lines.push(L.specialist);

  const questionsRows = input.questions.map((q) => {
    const a = q.answers.length ? q.answers[q.answers.length - 1] : null;
    const tq = [...q.translations].reverse().find((t) => !t.answerId && !t.stale) ?? null;
    const ta = a ? [...q.translations].reverse().find((t) => t.answerId === a.id && !t.stale) ?? null : null;
    const it = q.itemId ? allItems.get(q.itemId) : undefined;
    return {
      id: q.id, text: q.text, lang: q.lang, status: q.status, itemTitle: it ? textOf(it, lang) : null,
      answer: a ? { text: a.text, lang: a.lang, verification: 'seller_claim' as const } : null,
      translation: tq ? { text: tq.text, lang: tq.targetLang, origin: tq.origin } : null,
      answerTranslation: ta ? { text: ta.text, lang: ta.targetLang, origin: ta.origin } : null,
    };
  });

  const snapshot: ReportSnapshot = {
    schemaVersion: 'report-v0.1',
    snapshotId: '',
    generatedAt: now.toISOString(),
    lang, dir: S.dir,
    version: { number: null, label: S.versionDraft },
    caseRef: { caseId: c.id, shortRef: c.id.slice(0, 8).toUpperCase(), createdAt: c.createdAt, profileVersion: c.version },
    property: {
      kicker,
      title: ov ? (Lz ? Lz.title(ov) : ov.identity.title) : `${typeWord}, ${prof.area_m2 ?? '?'} ${S.m2}${location ? `, ${location}` : ''}`,
      subtype: ((v: string | null) => (v && Lz ? Lz.value(v, 'subtype') : v))(ov?.identity.subtype ?? (prof.subtype as string | undefined) ?? null),
      facts,
    },
    overviewAvailable: !!ov,
    generator: ov ? { provider: ov.generator.provider, kind: ov.generator.kind } : null,
    summary,
    sections: { observed, documented, claimed, reasoning, unknown, noIssue, specialists, nextTests, sources },
    aiDraft: latestDraft(input.aggregate),
    checklist: items.map((i) => ({
      code: i.code, element: i.element, elementLabel: (ELEMENTS[i.element]?.label as unknown as Record<string, string> | undefined)?.[lang] ?? ELEMENTS[i.element]?.label.en ?? i.element,
      title: textOf(i, lang), status: i.status, comment: i.comment, critical: crit(i), basis: i.basis, photoIds: photosOf.get(i.id) ?? [],
    })),
    questions: questionsRows,
    photos,
  };
  snapshot.snapshotId = snapshotHash(snapshot);
  return snapshot;
}

function sha256Buf(b: Buffer): string { return createHash('sha256').update(b).digest('hex'); }

/** Content hash: identical data gives the identical id; the id field itself is excluded. */
export function snapshotHash(s: ReportSnapshot): string {
  return sha(JSON.stringify({ ...s, snapshotId: '' })).slice(0, 12);
}

export function langFromCase(l: Lang | undefined): ReportLang { return l === 'ru' || l === 'sr' || l === 'he' ? l : 'en'; }
