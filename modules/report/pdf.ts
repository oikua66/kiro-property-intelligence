import { createRequire } from 'node:module';
import PDFDocument from 'pdfkit';
import { reportStrings } from './i18n';
import type { EntryKind, ReportEntry, ReportSnapshot } from './types';

// Real vector PDF made with pdfkit (MIT). Fonts: DejaVu Sans (free licence, Latin + Cyrillic + more) from node_modules,
// so rendering needs no network and gives the same bytes for the same snapshot.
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
  if (s.lang !== 'en') return Promise.reject(new PdfLanguageError('PDF is available in English only for now'));
  const S = reportStrings(s.lang);
  const created = new Date(s.generatedAt);
  const doc = new PDFDocument({
    size: 'A4', margins: { top: M.top, bottom: M.bottom, left: M.side, right: M.side }, bufferPages: true, autoFirstPage: true,
    font: FONT.regular, lang: s.lang, displayTitle: true, compress: true,
    info: { Title: `${S.title} — ${s.property.title}`, Author: 'Your Little Engineer (digital assistant)', Subject: 'Preliminary digital assessment', Creator: 'Your Little Engineer', Producer: 'pdfkit', CreationDate: created, ModDate: created },
  });
  doc.registerFont('R', FONT.regular).registerFont('B', FONT.bold).registerFont('Mono', FONT.mono);
  const chunks: Buffer[] = [];
  doc.on('data', (b: Buffer) => chunks.push(b));
  const done = new Promise<Buffer>((resolve, reject) => { doc.on('end', () => resolve(Buffer.concat(chunks))); doc.on('error', reject); });

  const W = doc.page.width - M.side * 2;
  const X = M.side;
  const bottom = () => doc.page.height - M.bottom;
  const ensure = (h: number) => { if (doc.y + h > bottom()) doc.addPage(); };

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
    if (kind) mark(kind, X, y + 3.5);
    doc.font('B').fontSize(14).fillColor(C.ink).text(title, kind ? X + 18 : X, y, { width: W - 18 });
    doc.moveDown(0.25); rule(1.6, false, C.ink); doc.moveDown(0.35);
  };

  const plainList = (items: string[]) => {
    if (!items.length) { doc.font('R').fontSize(10).fillColor(C.muted).text(S.empty, X, doc.y, { width: W }); return; }
    items.forEach((t, i) => {
      doc.font('R').fontSize(10);
      const h = doc.heightOfString(`${i + 1}. ${t}`, { width: W });
      ensure(h + 8);
      doc.fillColor(C.ink).text(`${i + 1}. ${t}`, X, doc.y, { width: W });
      doc.moveDown(0.3); rule(0.6, true); doc.moveDown(0.3);
    });
  };

  const entries = (list: ReportEntry[]) => {
    if (!list.length) { doc.font('R').fontSize(10).fillColor(C.muted).text(S.empty, X, doc.y, { width: W }); doc.moveDown(0.3); return; }
    for (const e of list) {
      const indent = e.critical ? 30 : 18;
      const tw = W - indent;
      const label = `${e.critical ? `${S.critical.toUpperCase()} · ` : ''}${S.kind[e.kind].toUpperCase()}`;
      const title = e.title + (e.source ? `  · ${e.source}` : '');
      const detail = [e.detail, e.photos ? `photos: ${e.photos}` : ''].filter(Boolean).join(' · ');
      doc.font('Mono').fontSize(7);
      let h = doc.heightOfString(label, { width: tw });
      doc.font('B').fontSize(10); h += doc.heightOfString(title, { width: tw });
      if (detail) { doc.font('R').fontSize(9.5); h += doc.heightOfString(detail, { width: tw }) + 2; }
      ensure(h + 12);
      const y = doc.y;
      if (e.critical) mark('critical', X, y + 1);
      mark(e.kind, X + (e.critical ? 13 : 0), y + 1);
      doc.font('Mono').fontSize(7).fillColor(e.critical ? C.safetyText : C.muted).text(label, X + indent, y, { width: tw });
      if (e.source) {
        doc.font('B').fontSize(10).fillColor(C.ink).text(e.title, X + indent, doc.y, { width: tw, continued: true });
        doc.font('Mono').fontSize(8).fillColor(C.muted).text(`  · ${e.source}`);
      } else doc.font('B').fontSize(10).fillColor(C.ink).text(e.title, X + indent, doc.y, { width: tw });
      if (detail) doc.font('R').fontSize(9.5).fillColor(C.ink2).text(detail, X + indent, doc.y + 1, { width: tw });
      doc.moveDown(0.35); rule(0.6, true); doc.moveDown(0.35);
    }
  };

  // ---- header ----
  doc.font('Mono').fontSize(8).fillColor(C.muted).text(s.property.kicker, X, M.top, { width: W, characterSpacing: 0.8 });
  doc.font('B').fontSize(22).fillColor(C.ink).text(S.title, X, doc.y + 2, { width: W });
  doc.font('Mono').fontSize(8).fillColor(C.muted).text(`${S.versionLine(s.version.label, s.generatedAt.slice(0, 10))} · ${S.caseRef} ${s.caseRef.shortRef} · snapshot ${s.snapshotId}`, X, doc.y + 2, { width: W });
  doc.moveDown(0.8);
  doc.font('R').fontSize(9.5);
  const dh = doc.heightOfString(S.disclaimer, { width: W - 24 }) + 18;
  const dy = doc.y;
  doc.save().lineWidth(1.6).roundedRect(X, dy, W, dh, 8).fillAndStroke(C.blueT, C.blue).restore();
  doc.fillColor(C.ink).text(S.disclaimer, X + 12, dy + 9, { width: W - 24 });
  doc.y = dy + dh + 10;

  // property card
  doc.font('B').fontSize(12).fillColor(C.ink).text(s.property.title, X, doc.y, { width: W });
  if (s.property.subtype) doc.font('Mono').fontSize(8).fillColor(C.muted).text(s.property.subtype, X, doc.y + 1, { width: W });
  if (s.property.facts.length) doc.font('R').fontSize(9.5).fillColor(C.ink2).text(s.property.facts.map((f) => `${f.label}: ${f.value}`).join('   ·   '), X, doc.y + 3, { width: W });

  heading(S.summary);
  plainList(s.summary.lines);
  if (!s.overviewAvailable) { doc.font('R').fontSize(10).fillColor(C.muted).text(S.noOverview, X, doc.y, { width: W }); }

  const sec = s.sections;
  heading(S.h.observed, 'observed'); entries(sec.observed);
  heading(S.h.documented, 'documented'); entries(sec.documented);
  heading(S.h.claimed, 'claimed'); entries(sec.claimed);
  heading(S.h.reasoning, 'inferred'); entries(sec.reasoning);
  heading(S.h.unknown, 'unknown'); entries(sec.unknown);
  heading(S.h.noIssue, 'no_issue');
  doc.font('R').fontSize(9).fillColor(C.ok).text(S.noIssueBound, X, doc.y, { width: W }); doc.moveDown(0.3);
  entries(sec.noIssue);
  heading(S.h.specialists); plainList(sec.specialists);
  heading(S.h.nextTests); plainList(sec.nextTests);
  heading(S.h.sources); entries(sec.sources);

  // appendix A: checklist
  heading(S.h.checklist);
  if (!s.checklist.length) plainList([]);
  s.checklist.forEach((r, i) => {
    const line = `${i + 1}. ${r.critical ? `[${S.critical}] ` : ''}${r.title} — ${S.status[r.status]}${r.photoIds.length ? ` · photos: ${r.photoIds.length}` : ''}`;
    doc.font('R').fontSize(9.5);
    const h = doc.heightOfString(line, { width: W }) + (r.comment ? doc.heightOfString(r.comment, { width: W - 14 }) : 0);
    ensure(h + 8);
    doc.fillColor(r.status === 'attention' ? C.safetyText : C.ink).text(line, X, doc.y, { width: W });
    if (r.comment) doc.fillColor(C.ink2).text(r.comment, X + 14, doc.y, { width: W - 14 });
    doc.moveDown(0.2); rule(0.5, true); doc.moveDown(0.25);
  });

  // appendix B: questions
  heading(S.h.questions);
  if (!s.questions.length) plainList([]);
  for (const q of s.questions) {
    const parts = [
      q.text,
      q.translation ? `${S.translation} (${q.translation.lang}, ${q.translation.origin}): ${q.translation.text}` : '',
      `${S.qStatus[q.status]}${q.answer ? ` — ${S.sellerSaid} (${S.kind.claimed.toLowerCase()}): ${q.answer.text}` : ''}`,
      q.answerTranslation ? `${S.translation} (${q.answerTranslation.lang}): ${q.answerTranslation.text}` : '',
    ].filter(Boolean);
    doc.font('R').fontSize(9.5);
    const h = parts.reduce((a, p) => a + doc.heightOfString(p, { width: W - 18 }), 0);
    ensure(h + 10);
    const y = doc.y;
    mark(q.answer ? 'claimed' : 'unknown', X, y + 1);
    doc.font('B').fillColor(C.ink).text(parts[0], X + 18, y, { width: W - 18 });
    doc.font('R').fillColor(C.ink2);
    for (const p of parts.slice(1)) doc.text(p, X + 18, doc.y, { width: W - 18 });
    doc.moveDown(0.3); rule(0.5, true); doc.moveDown(0.3);
  }

  // appendix C: photos (JPEG/PNG embedded; other formats and missing files explained)
  heading(S.h.photos);
  if (!s.photos.length) plainList([]);
  for (const p of s.photos) {
    const caption = `${S.photo(p.index)}${p.itemTitle ? ` — ${p.itemTitle}` : ''}`;
    const meta = `${p.capturedAt.slice(0, 16).replace('T', ' ')} UTC · ${p.mimeType} · ${Math.max(1, Math.round(p.sizeBytes / 1024))} KB · sha256 ${p.sha256.slice(0, 12)}`;
    const embeddable = p.available && p.data && (p.mimeType === 'image/jpeg' || p.mimeType === 'image/png');
    ensure((embeddable ? 210 : 40) + 30);
    doc.font('B').fontSize(10).fillColor(C.ink).text(caption, X, doc.y, { width: W });
    doc.font('Mono').fontSize(7.5).fillColor(C.muted).text(meta, X, doc.y, { width: W });
    doc.moveDown(0.3);
    if (embeddable) {
      const y = doc.y;
      try {
        doc.image(Buffer.from(p.data!, 'base64'), X, y, { fit: [W * 0.6, 200] });
        doc.y = y + 206;
      } catch {
        doc.font('R').fontSize(9).fillColor(C.muted).text(S.photoMissing, X, y, { width: W });
      }
    } else {
      doc.font('R').fontSize(9).fillColor(C.muted).text(p.available ? S.photoNoPdf : (p.reason ?? S.photoMissing), X, doc.y, { width: W });
    }
    doc.moveDown(0.3); rule(0.5, true); doc.moveDown(0.4);
  }

  // closing statement
  ensure(60);
  doc.moveDown(0.8);
  doc.font('R').fontSize(8.5).fillColor(C.muted).text(`${S.created}: ${s.generatedAt.replace('T', ' ').slice(0, 16)} UTC · ${S.caseRef} ${s.caseRef.caseId}${s.generator ? ` · ${S.generatedBy}: ${s.generator.provider} (${s.generator.kind})` : ''}`, X, doc.y, { width: W });
  doc.text(S.disclaimer, X, doc.y + 2, { width: W });

  // footer on every page
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    const old = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;
    doc.font('Mono').fontSize(7).fillColor(C.muted)
      .text(`${S.page(i + 1, range.count)} · ${S.caseRef} ${s.caseRef.shortRef} · snapshot ${s.snapshotId} · preliminary digital assessment`, X, doc.page.height - 34, { width: W, align: 'center', lineBreak: false });
    doc.page.margins.bottom = old;
  }
  doc.end();
  return done;
}
