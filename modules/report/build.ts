import { createHash } from 'node:crypto';
import { ELEMENTS } from '../inspection-case/checklist-rules';
import type { CaseAggregate, CaseChecklistItem, Lang } from '../inspection-case/types';
import type { SellerQuestionView } from '../inspection-case/questions/types';
import type { FreeOverview } from '../property-intake/types';
import { reportStrings } from './i18n';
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

/** Who to ask, by checklist element. Only used where the case data points at that element. */
const SPECIALIST: Record<string, string> = {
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
};
const NEXT_TEST: Record<string, string> = {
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
};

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
    kind: 'observed', critical: crit(i), title: textOf(i, lang), detail: S.entry.issueSeen(i.comment.trim()), source: 'visit', photos: photosOf.get(i.id)?.length ?? 0,
  }));
  observed.sort((a, b) => Number(b.critical) - Number(a.critical));

  const documented: ReportEntry[] = (ov?.characteristics ?? []).filter((s) => s.status === 'confirmed').map((s) => ({
    kind: 'documented', critical: false, title: s.text, source: [...new Set(s.citations.map((x) => x.sourceId))].join(', '),
  }));

  const claimed: ReportEntry[] = (ov?.uncertain ?? []).map((s) => ({
    kind: 'claimed', critical: false, title: s.text.replace(/ \(stated by the listing or seller, not verified\)$/, ''),
    source: [...new Set(s.citations.map((x) => x.sourceId))].join(', '),
  }));
  for (const q of input.questions) {
    const a = q.answers.length ? q.answers[q.answers.length - 1] : null;
    if (!a) continue;
    claimed.push({ kind: 'claimed', critical: false, title: q.text, detail: `${S.sellerSaid}: ${a.text}`, source: 'seller answer', lang: a.lang !== lang ? a.lang : undefined });
  }

  const reasoning: ReportEntry[] = [];
  for (const s of ov?.characteristics ?? []) if (s.status === 'inferred') reasoning.push({ kind: 'inferred', critical: false, title: s.text.replace(/ \(inferred\)$/, ''), source: [...new Set(s.citations.map((x) => x.sourceId))].join(', ') });
  for (const f of ov?.focusAreas ?? []) if (f.status === 'inferred' || f.status === 'reported') reasoning.push({ kind: 'inferred', critical: true, title: f.title, detail: f.why, source: f.basis.join(', ').replace(/_/g, ' ') });
  // K-017: AI reasoning stays "inferred"; it is never an observation. Marker text is English for now (PDF is English only).
  const aiSrc = (cs: Array<{ sourceId: string }>) => (cs.length ? `AI analysis · ${[...new Set(cs.map((c) => c.sourceId))].join(', ')}` : 'AI analysis · no source quote');
  for (const r of ov?.ai?.risks ?? []) reasoning.push({ kind: 'inferred', critical: false, title: `Possible risk (AI): ${r.title}`, detail: `${r.why} Not observed; to be checked.`.trim(), source: aiSrc(r.citations) });
  for (const d of ov?.ai?.directions ?? []) reasoning.push({ kind: 'inferred', critical: false, title: `Suggested check (AI): ${d.title}`, detail: d.why || undefined, source: aiSrc(d.citations) });

  const unknown: ReportEntry[] = [];
  for (const i of items.filter((x) => x.status === 'not_checked' && crit(x))) unknown.push({ kind: 'not_checked', critical: true, title: `${S.entry.criticalNotChecked}: ${textOf(i, lang)}` });
  for (const x of ov?.contradictions ?? []) unknown.push({ kind: 'unknown', critical: true, title: `${S.entry.contradiction}: ${x.text}` });
  for (const i of items.filter((x) => x.status === 'not_applicable')) unknown.push({ kind: 'couldnt_check', critical: crit(i), title: textOf(i, lang), detail: S.entry.couldntCheck(i.comment.trim()) });
  for (const m of ov?.missing ?? []) unknown.push({ kind: 'unknown', critical: false, title: m.question, detail: S.entry.missing });
  for (const q of ov?.ai?.sellerQuestions ?? []) unknown.push({ kind: 'unknown', critical: false, title: q.text, detail: `Suggested question (AI), not asked yet.${q.why ? ` ${q.why}` : ''}`, source: aiSrc(q.citations) });
  for (const q of input.questions) {
    if (q.answers.length) continue;
    unknown.push({ kind: 'unknown', critical: false, title: q.text, detail: q.status === 'no_answer' ? S.entry.noAnswer : S.entry.unanswered, lang: q.lang !== lang ? q.lang : undefined });
  }
  for (const i of items.filter((x) => x.status === 'not_checked' && !crit(x))) unknown.push({ kind: 'not_checked', critical: false, title: textOf(i, lang) });

  const noIssue: ReportEntry[] = items.filter((i) => i.status === 'ok').map((i) => ({
    kind: 'no_issue', critical: false, title: textOf(i, lang), detail: S.entry.noIssue(i.comment.trim()), photos: photosOf.get(i.id)?.length ?? 0,
  }));

  // specialists and next tests: only for elements the data points at (issue seen, or "check first" not checked)
  const flagged = new Set<string>();
  for (const i of items) if (i.status === 'attention' || ((i.status === 'not_checked' || i.status === 'not_applicable') && crit(i))) flagged.add(i.element);
  if ((ov?.contradictions ?? []).some((x) => x.field === 'area_m2' || x.field === 'permits' || x.field === 'plot_m2')) flagged.add('documents');
  const flaggedOrdered = [...flagged].sort((a, b) => elementOrder(a) - elementOrder(b));
  const specialists = [...new Set(flaggedOrdered.map((e) => SPECIALIST[e]).filter(Boolean))];
  const nextTests = [...new Set(flaggedOrdered.map((e) => NEXT_TEST[e]).filter(Boolean))];

  const sources: ReportEntry[] = (ov?.sources ?? []).map((s) => ({
    kind: s.extraction === 'unsupported' ? 'unknown' : s.kind === 'official_record' ? 'documented' : 'claimed',
    critical: false, title: s.label, detail: `${s.kind.replace(/_/g, ' ')} · ${s.extraction}${s.notes.length ? ` · ${s.notes[0]}` : ''}`, source: s.id,
  }));
  const checkedAt = items.filter((i) => i.status !== 'not_checked').map((i) => i.updatedAt).sort().pop();
  if (checkedAt) sources.push({ kind: 'observed', critical: false, title: S.entry.visit(day(checkedAt), agg.evidence.length), source: 'visit' });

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
  const typeWord = String(prof.type ?? ov?.identity.propertyType ?? 'property');
  const location = ov?.identity.location ?? [prof.city, prof.country].filter(Boolean).join(', ');
  const kicker = [typeWord, location].filter(Boolean).join(' · ').toUpperCase();
  const facts: Array<{ label: string; value: string }> = [];
  const fact = (label: string, v: unknown, suffix = '') => { if (v !== undefined && v !== null && v !== '') facts.push({ label, value: `${v}${suffix}` }); };
  fact('Area (as used for the checklist)', prof.area_m2, ' m²');
  fact('Plot', prof.plot_m2, ' m²');
  fact('Storeys', prof.type === 'house' ? prof.floors : undefined);
  if (prof.unit_floor !== undefined && prof.building_floors !== undefined) fact('Floor', `${prof.unit_floor} of ${prof.building_floors}`);
  fact('Year built (claimed)', prof.year_built_claimed);
  fact('Heating (claimed)', prof.heating);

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
    property: { kicker, title: ov?.identity.title ?? `${typeWord}, ${prof.area_m2 ?? '?'} m²${location ? `, ${location}` : ''}`, subtype: ov?.identity.subtype ?? (prof.subtype as string | undefined) ?? null, facts },
    overviewAvailable: !!ov,
    generator: ov ? { provider: ov.generator.provider, kind: ov.generator.kind } : null,
    summary,
    sections: { observed, documented, claimed, reasoning, unknown, noIssue, specialists, nextTests, sources },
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

export function langFromCase(l: Lang | undefined): ReportLang { return l === 'ru' || l === 'sr' ? l : 'en'; }
