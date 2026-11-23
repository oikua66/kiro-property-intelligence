import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { stripControls, visualRunsRtl } from './bidi';
import { reportStrings } from './i18n';
import { DRAFT_LABELS } from './ai-draft';
import type { EntryKind, ReportEntry, ReportSnapshot } from './types';

// Real vector PDF made with pdfkit (MIT). Fonts: DejaVu Sans (free licence, Latin + Cyrillic + Hebrew) from node_modules,
// so rendering needs no network and gives the same bytes for the same snapshot.
// K-018 rework: Hebrew (dir rtl) uses its own line wrapping and bidi run ordering (bidi.ts), right-aligned layout and
// marks on the right. DejaVu Sans Mono has no Hebrew glyphs, so mono labels use DejaVu Sans in RTL (design HANDOFF §6).
const req = createRequire(__filename);
const FONT = {
  regular: req.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf'),
  bold: req.resolve('dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf'),
  mono: req.resolve('dejavu-fonts-ttf/ttf/DejaVuSansMono.ttf'),
};

const C = { ink: '#2b2f36', ink2: '#4a4f57', muted: '#5a5f68', rule: '#b9b3a6', blue: '#2f5f93', blueT: '#e6eef7', safety: '#c2491a', safetyText: '#a33d14', ok: '#2f6b3a' };
const M = { top: 50, bottom: 56, side: 50 };

export class PdfLanguageError extends Error {}

/** Renders the snapshot to PDF bytes. Pure function of the snapshot (dates come from the snapshot, not the clock). */
export function renderReportPdf(s: ReportSnapshot): Promise<Buffer> {
  const S = reportStrings(s.lang);
  const rtl = s.dir === 'rtl';
  const created = new Date(s.generatedAt);
  const doc = new PDFDocument({
    size: 'A4', margins: { top: M.top, bottom: M.bottom, left: M.side, right: M.side }, bufferPages: true, autoFirstPage: true,
    font: FONT.regular, lang: s.lang, displayTitle: true, compress: true,
    info: { Title: stripControls(`${S.title} — ${s.property.title}`), Author: 'Your Little Engineer (digital assistant)', Subject: S.subject, Creator: 'Your Little Engineer', Producer: 'pdfkit', CreationDate: created, ModDate: created },
  });
  doc.registerFont('R', FONT.regular).registerFont('B', FONT.bold).registerFont('Mono', FONT.mono);
  const chunks: Buffer[] = [];
  doc.on('data', (b: Buffer) => chunks.push(b));
  const done = new Promise<Buffer>((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });

  const W = doc.page.width - M.side * 2;
  const X = M.side;
  const bottom = () => doc.page.height - M.bottom;
  const ensure = (h: number) => { if (doc.y + h > bottom()) doc.addPage(); };

  // ---- direction-aware text ----
  const face = (f: 'R' | 'B' | 'Mono') => doc.font(rtl && f === 'Mono' ? 'R' : f);
  /** Greedy word wrap in logical order (RTL only; LTR uses pdfkit's own wrapping). */
  const wrap = (text: string, width: number): string[] => {
    const out: string[] = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const cand = line ? `${line} ${word}` : word;
        if (doc.widthOfString(stripControls(cand)) <= width || !line) {
          if (!line && doc.widthOfString(stripControls(cand)) > width) {
            // a single word longer than the line: break it by characters
            let part = '';
            for (const ch of word) { if (part && doc.widthOfString(stripControls(part + ch)) > width) { out.push(part); part = ''; } part += ch; }
            line = part;
          } else line = cand;
        } else { out.push(line); line = word; }
      }
      out.push(line);
    }
    return out;
  };
  const drawLine = (line: string, x: number, y: number, width: number, align: 'right' | 'center') => {
    const runs = visualRunsRtl(line).filter((r) => r.text);
    const total = runs.reduce((a, r) => a + doc.widthOfString(r.text), 0);
    let cx = align === 'center' ? x + (width - total) / 2 : x + width - total;
    for (const r of runs) { doc.text(r.text, cx, y, { lineBreak: false }); cx += doc.widthOfString(r.text); }
  };
  /** Writes wrapped text; LTR is exactly the previous pdfkit call. */
  const T = (text: string, x: number, y: number, o: { width: number; align?: 'center' }) => {
    if (!rtl) { doc.text(stripControls(text), x, y, o.align ? { width: o.width, align: o.align } : { width: o.width }); return; }
    const lh = doc.currentLineHeight(true);
    let cy = y;
    for (const line of wrap(text, o.width)) { if (line) drawLine(line, x, cy, o.width, o.align === 'center' ? 'center' : 'right'); cy += lh; }
    doc.x = x; doc.y = cy;
  };
  const Hs = (text: string, width: number) => (rtl ? wrap(text, width).length * doc.currentLineHeight(true) : doc.heightOfString(stripControls(text), { width }));
  /** x of a mark: left edge in LTR, right edge in RTL. `slot` 0 = first mark, 1 = second. */
  const markX = (slot: number) => (rtl ? X + W - 10 - slot * 13 : X + slot * 13);
  /** text box after `indent` points of marks. */
  /** User text inside a Hebrew line keeps its own direction (FSI…PDI, see bidi.ts). */
  const iso = (t: string) => (rtl && t ? `\u2068${t}\u2069` : t);
  const box = (indent: number) => ({ x: rtl ? X : X + indent, w: W - indent });

  // ---- vector marks (shape + word; same set as the HTML) ----
  const mark = (k: EntryKind | 'critical', x: number, y: number) => {
    doc.save();
    const cx = x + 5, cy = y + 5;
    switch (k) {
      case 'observed': doc.circle(cx, cy, 4.2).fill(C.blue); break;
      case 'documented': doc.lineWidth(1).rect(x + 1.5, y, 7, 10).stroke(C.blue); doc.moveTo(x + 3, y + 3.5).lineTo(x + 7, y + 3.5).moveTo(x + 3, y + 6).lineTo(x + 7, y + 6).stroke(C.blue); break;
      case 'claimed': doc.lineWidth(1).moveTo(x, y + 1).lineTo(x + 10, y + 1).lineTo(x + 10, y + 7).lineTo(x + 5, y + 7).lineTo(x + 2.5, y + 9.5).lineTo(x + 2.5, y + 7).lineTo(x, y + 7).closePath().stroke(C.ink); break;
      case 'inferred': doc.lineWidth(1).dash(1.6, { space: 1.4 }).circle(cx, cy, 4.2).stroke(C.blue).undash(); break;
      case 'unknown': case 'not_checked':
        doc.lineWidth(1).circle(cx, cy, 4.4).stroke(C.muted); doc.font('B').fontSize(6.5).fillColor(C.muted).text('?', x + 3.2, y + 1.4, { lineBreak: false }); break;
      case 'couldnt_check': doc.lineWidth(1).circle(cx, cy, 4.4).stroke(C.muted); doc.moveTo(x + 2, y + 8).lineTo(x + 8, y + 2).stroke(C.muted); break;
      case 'no_issue': doc.rect(x, y, 10, 10).fill(C.ok); doc.lineWidth(1.4).moveTo(x + 2.5, y + 5.2).lineTo(x + 4.4, y + 7.2).lineTo(x + 7.8, y + 3).stroke('#ffffff'); break;
      case 'critical': doc.moveTo(cx, y).lineTo(x + 10.5, y + 10).lineTo(x - 0.5, y + 10).closePath().fill(C.safety); doc.font('B').fontSize(6).fillColor('#ffffff').text('!', x + 3.6, y + 3, { lineBreak: false }); break;
    }
    doc.restore();
  };

  const rule = (weight: number, dashed: boolean, color = C.rule) => {
    const y = doc.y;
    doc.save().lineWidth(weight);
    if (dashed) doc.dash(2, { space: 2 });
    doc.moveTo(X, y).lineTo(X + W, y).stroke(color);
    if (dashed) doc.undash();
    doc.restore();
  };

  const heading = (title: string, kind?: EntryKind) => {
    ensure(48);
    doc.moveDown(0.9);
    const y = doc.y;
    if (kind) mark(kind, markX(0), y + 3.5);
    doc.font('B').fontSize(14).fillColor(C.ink);
    if (rtl) T(title, X, y, { width: kind ? W - 18 : W });
    else doc.text(title, kind ? X + 18 : X, y, { width: W - 18 });
    doc.moveDown(0.25); rule(1.6, false, C.ink); doc.moveDown(0.35);
  };

  const plainList = (items: string[]) => {
    if (!items.length) { doc.font('R').fontSize(10).fillColor(C.muted); T(S.empty, X, doc.y, { width: W }); return; }
    items.forEach((t, i) => {
      doc.font('R').fontSize(10);
      const line = rtl ? `${i + 1}. ${t}` : `${i + 1}. ${t}`;
      const h = Hs(line, W);
      ensure(h + 8);
      doc.fillColor(C.ink); T(line, X, doc.y, { width: W });
      doc.moveDown(0.3); rule(0.6, true); doc.moveDown(0.3);
    });
  };

  const entries = (list: ReportEntry[]) => {
    if (!list.length) { doc.font('R').fontSize(10).fillColor(C.muted); T(S.empty, X, doc.y, { width: W }); doc.moveDown(0.3); return; }
    for (const e of list) {
      const indent = e.critical ? 30 : 18;
      const { x: tx, w: tw } = box(indent);
      const label = `${e.critical ? `${S.critical.toUpperCase()} · ` : ''}${S.kind[e.kind].toUpperCase()}`;
      const title = e.title + (e.source ? `  · ${e.source}` : '');
      const detail = [e.detail, e.photos ? S.photosCount(e.photos) : ''].filter(Boolean).join(' · ');
      face('Mono').fontSize(7);
      let h = Hs(label, tw);
      doc.font('B').fontSize(10); h += Hs(title, tw);
      if (detail) { doc.font('R').fontSize(9.5); h += Hs(detail, tw) + 2; }
      ensure(h + 12);
      const y = doc.y;
      if (e.critical) mark('critical', markX(0), y + 1);
      mark(e.kind, markX(e.critical ? 1 : 0), y + 1);
      face('Mono').fontSize(7).fillColor(e.critical ? C.safetyText : C.muted); T(label, tx, y, { width: tw });
      if (rtl) {
        doc.font('B').fontSize(10).fillColor(C.ink); T(e.title, tx, doc.y, { width: tw });
        if (e.source) { doc.font('R').fontSize(8).fillColor(C.muted); T(`· ${e.source}`, tx, doc.y, { width: tw }); }
      } else if (e.source) {
        doc.font('B').fontSize(10).fillColor(C.ink).text(e.title, X + indent, doc.y, { width: tw, continued: true });
        doc.font('Mono').fontSize(8).fillColor(C.muted).text(`  · ${e.source}`);
      } else doc.font('B').fontSize(10).fillColor(C.ink).text(e.title, X + indent, doc.y, { width: tw });
      if (detail) { doc.font('R').fontSize(9.5).fillColor(C.ink2); T(detail, tx, doc.y + 1, { width: tw }); }
      doc.moveDown(0.35); rule(0.6, true); doc.moveDown(0.35);
    }
  };

  // ---- header ----
  face('Mono').fontSize(8).fillColor(C.muted);
  if (rtl) T(s.property.kicker, X, M.top, { width: W });
  else doc.text(s.property.kicker, X, M.top, { width: W, characterSpacing: 0.8 });
  doc.font('B').fontSize(22).fillColor(C.ink); T(S.title, X, doc.y + 2, { width: W });
  face('Mono').fontSize(8).fillColor(C.muted); T(`${S.versionLine(s.version.label, s.generatedAt.slice(0, 10))} · ${S.caseRef} ${s.caseRef.shortRef} · ${S.snapshot} ${s.snapshotId}`, X, doc.y + 2, { width: W });
  doc.moveDown(0.8);
  doc.font('R').fontSize(9.5);
  const dh = Hs(S.disclaimer, W - 24) + 18;
  const dy = doc.y;
  doc.save().lineWidth(1.6).roundedRect(X, dy, W, dh, 8).fillAndStroke(C.blueT, C.blue).restore();
  doc.fillColor(C.ink); T(S.disclaimer, X + 12, dy + 9, { width: W - 24 });
  doc.y = dy + dh + 10;

  // property card
  doc.font('B').fontSize(12).fillColor(C.ink); T(s.property.title, X, doc.y, { width: W });
  if (s.property.subtype) { face('Mono').fontSize(8).fillColor(C.muted); T(s.property.subtype, X, doc.y + 1, { width: W }); }
  if (s.property.facts.length) { doc.font('R').fontSize(9.5).fillColor(C.ink2); T(s.property.facts.map((f) => `${f.label}: ${f.value}`).join('   ·   '), X, doc.y + 3, { width: W }); }

  heading(S.summary);
  plainList(s.summary.lines);
  if (!s.overviewAvailable) { doc.font('R').fontSize(10).fillColor(C.muted); T(S.noOverview, X, doc.y, { width: W }); }
  // K-018 function C: AI preliminary report (only when a draft exists)
  if (s.aiDraft) {
    const d = s.aiDraft, L = DRAFT_LABELS[(s.lang in DRAFT_LABELS ? s.lang : 'en') as keyof typeof DRAFT_LABELS];
    heading(L.title);
    doc.font('R').fontSize(9).fillColor(C.muted); T(`${L.note} (${d.model}, ${d.generatedAt.slice(0, 10)})`, X, doc.y, { width: W }); doc.moveDown(0.3);
    doc.font('R').fontSize(10).fillColor(C.ink); T(d.summary, X, doc.y, { width: W }); doc.moveDown(0.3);
    for (const [h, xs] of [[L.established, d.established], [L.contradictions, d.contradictions], [L.risks, d.risks], [L.unknowns, d.unknowns], [L.nextSteps, d.nextSteps]] as const) {
      if (!xs.length) continue;
      doc.font('B').fontSize(10).fillColor(C.ink); T(h, X, doc.y, { width: W }); plainList([...xs]);
    }
  }

  const sec = s.sections;
  heading(S.h.observed, 'observed'); entries(sec.observed);
  heading(S.h.documented, 'documented'); entries(sec.documented);
  heading(S.h.claimed, 'claimed'); entries(sec.claimed);
  heading(S.h.reasoning, 'inferred'); entries(sec.reasoning);
  heading(S.h.unknown, 'unknown'); entries(sec.unknown);
  heading(S.h.noIssue, 'no_issue');
  doc.font('R').fontSize(9).fillColor(C.ok); T(S.noIssueBound, X, doc.y, { width: W }); doc.moveDown(0.3);
  entries(sec.noIssue);
  heading(S.h.specialists); plainList(sec.specialists);
  heading(S.h.nextTests); plainList(sec.nextTests);
  heading(S.h.sources); entries(sec.sources);

  // appendix A: checklist
  heading(S.h.checklist);
  if (!s.checklist.length) plainList([]);
  s.checklist.forEach((r, i) => {
    const line = `${i + 1}. ${r.critical ? `[${S.critical}] ` : ''}${r.title} — ${S.status[r.status]}${r.photoIds.length ? ` · ${S.photosCount(r.photoIds.length)}` : ''}`;
    doc.font('R').fontSize(9.5);
    const h = Hs(line, W) + (r.comment ? Hs(r.comment, W - 14) : 0);
    ensure(h + 8);
    doc.fillColor(r.status === 'attention' ? C.safetyText : C.ink); T(line, X, doc.y, { width: W });
    if (r.comment) { doc.fillColor(C.ink2); T(iso(r.comment), rtl ? X : X + 14, doc.y, { width: W - 14 }); }
    doc.moveDown(0.2); rule(0.5, true); doc.moveDown(0.25);
  });

  // appendix B: questions
  heading(S.h.questions);
  if (!s.questions.length) plainList([]);
  for (const q of s.questions) {
    const parts = [
      iso(q.text),
      q.translation ? `${S.translation} (${q.translation.lang}, ${q.translation.origin}): ${iso(q.translation.text)}` : '',
      `${S.qStatus[q.status]}${q.answer ? ` — ${S.sellerSaid} (${S.kind.claimed.toLowerCase()}): ${iso(q.answer.text)}` : ''}`,
      q.answerTranslation ? `${S.translation} (${q.answerTranslation.lang}): ${iso(q.answerTranslation.text)}` : '',
    ].filter(Boolean);
    doc.font('R').fontSize(9.5);
    const { x: qx, w: qw } = box(18);
    const h = parts.reduce((a, p) => a + Hs(p, qw), 0);
    ensure(h + 10);
    const y = doc.y;
    mark(q.answer ? 'claimed' : 'unknown', markX(0), y + 1);
    doc.font('B').fillColor(C.ink); T(parts[0], qx, y, { width: qw });
    doc.font('R').fillColor(C.ink2);
    for (const p of parts.slice(1)) T(p, qx, doc.y, { width: qw });
    doc.moveDown(0.3); rule(0.5, true); doc.moveDown(0.3);
  }

  // appendix C: photos (JPEG/PNG embedded; other formats and missing files explained)
  heading(S.h.photos);
  if (!s.photos.length) plainList([]);
  for (const p of s.photos) {
    const caption = `${S.photo(p.index)}${p.itemTitle ? ` — ${p.itemTitle}` : ''}`;
    const meta = `${p.capturedAt.slice(0, 16).replace('T', ' ')} UTC · ${p.mimeType} · ${Math.max(1, Math.round(p.sizeBytes / 1024))} ${S.kb} · sha256 ${p.sha256.slice(0, 12)}`;
    const embeddable = p.available && p.data && (p.mimeType === 'image/jpeg' || p.mimeType === 'image/png');
    ensure((embeddable ? 210 : 40) + 30);
    doc.font('B').fontSize(10).fillColor(C.ink); T(caption, X, doc.y, { width: W });
    face('Mono').fontSize(7.5).fillColor(C.muted); T(meta, X, doc.y, { width: W });
    doc.moveDown(0.3);
    if (embeddable) {
      const y = doc.y;
      try {
        doc.image(Buffer.from(p.data!, 'base64'), rtl ? X + W * 0.4 : X, y, { fit: [W * 0.6, 200], ...(rtl ? { align: 'right' as const } : {}) });
        doc.y = y + 206;
      } catch {
        doc.font('R').fontSize(9).fillColor(C.muted); T(S.photoMissing, X, y, { width: W });
      }
    } else {
      doc.font('R').fontSize(9).fillColor(C.muted); T(p.available ? S.photoNoPdf : (p.reason ?? S.photoMissing), X, doc.y, { width: W });
    }
    doc.moveDown(0.3); rule(0.5, true); doc.moveDown(0.4);
  }

  // closing statement
  ensure(60);
  doc.moveDown(0.8);
  const kindWord = s.generator ? ((S.generatorKind as Record<string, string>)[s.generator.kind] ?? s.generator.kind) : '';
  doc.font('R').fontSize(8.5).fillColor(C.muted);
  T(`${S.created}: ${s.generatedAt.replace('T', ' ').slice(0, 16)} UTC · ${S.caseRef} ${s.caseRef.caseId}${s.generator ? ` · ${S.generatedBy}: ${s.generator.provider} (${kindWord})` : ''}`, X, doc.y, { width: W });
  T(S.disclaimer, X, doc.y + 2, { width: W });

  // footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const old = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    const foot = `${S.page(i + 1, range.count)} · ${S.caseRef} ${s.caseRef.shortRef} · ${S.snapshot} ${s.snapshotId} · ${S.footerTag}`;
    face('Mono').fontSize(7).fillColor(C.muted);
    if (rtl) drawLine(foot, X, doc.page.height - 34, W, 'center');
    else doc.text(foot, X, doc.page.height - 34, { width: W, align: 'center', lineBreak: false });
    doc.page.margins.bottom = old;
  }
  doc.end();
  return done;
}
