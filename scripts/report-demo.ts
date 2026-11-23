// Writes example protocols (HTML + PDF) for the fictional demo apartment and house.
// Usage: npx tsx scripts/report-demo.ts <out-dir>
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { demoApartmentVisit, demoHouseVisit } from '../fixtures/report/demo-visit';
import { buildReportSnapshot, renderReportHtml, renderReportPdf } from '../modules/report';

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error('usage: tsx scripts/report-demo.ts <out-dir>');
  mkdirSync(out, { recursive: true });
  for (const [name, make] of [['apartment', demoApartmentVisit], ['house', demoHouseVisit]] as const) {
    const v = await make();
    const snap = await buildReportSnapshot({
      aggregate: v.aggregate, overview: v.overview, questions: v.questions, lang: 'en', now: new Date('2026-11-18T12:00:00Z'),
      readPhoto: async (id) => { const b = v.photos.get(id); if (!b) throw new Error('missing'); return { bytes: b, contentType: 'image/png' }; },
    });
    writeFileSync(join(out, `protocol-${name}.html`), renderReportHtml(snap));
    writeFileSync(join(out, `protocol-${name}.pdf`), await renderReportPdf(snap));
    writeFileSync(join(out, `snapshot-${name}.json`), JSON.stringify({ ...snap, photos: snap.photos.map(({ data: _d, ...p }) => p) }, null, 2));
    console.log(name, snap.snapshotId, 'items', snap.summary.total, 'checked', snap.summary.checked, 'photos', snap.photos.length);
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
