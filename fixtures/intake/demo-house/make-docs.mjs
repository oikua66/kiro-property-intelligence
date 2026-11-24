// K-022 demo house documents (fictional): a two-floor plan drawing and a cadastre extract, as PDF files.
// Usage: node scripts/make-demo-house-docs.mjs <outDir>   (the plan PDF is rendered to PNG separately for the photo set)
import PDFDocument from 'pdfkit';
import { createWriteStream } from 'node:fs';

const dir = process.argv[2] ?? '.';
const write = (f, opts, draw) => new Promise((res) => {
  const d = new PDFDocument({ margin: 30, ...opts }); const s = createWriteStream(`${dir}/${f}`); d.pipe(s); draw(d); d.end(); s.on('finish', res);
});
const font = '/Users/koretskiyoleksandr/kiro-property-intelligence/node_modules/dejavu-fonts-ttf/ttf/DejaVuSans.ttf';
const bold = '/Users/koretskiyoleksandr/kiro-property-intelligence/node_modules/dejavu-fonts-ttf/ttf/DejaVuSans-Bold.ttf';

await write('osnova-kuce.pdf', { size: 'A4', layout: 'landscape' }, (d) => {
  d.font(bold).fontSize(15).text('OSNOVA KUĆE — Kragujevac, Vinogradska 14 (izmišljeno, demo)', 30, 22);
  d.font(font).fontSize(9).text('Prizemlje i sprat, mere u metrima. Izradio prodavac 2024, nije overeno.', 30, 42);
  const room = (x, y, w, h, label) => { d.rect(x, y, w, h).stroke(); d.fontSize(10).text(label, x + 6, y + h / 2 - 10, { width: w - 12 }); };
  d.lineWidth(2);
  d.font(bold).fontSize(12).text('PRIZEMLJE (75 m²)', 40, 70);
  room(40, 90, 200, 130, 'Dnevna soba 6,2 x 4,0');
  room(240, 90, 140, 130, 'Kuhinja i trpezarija 4,4 x 4,0');
  room(40, 220, 120, 90, 'Kupatilo 2,6 x 2,2');
  room(160, 220, 110, 90, 'Kotlarnica (gasni kotao)');
  room(270, 220, 110, 90, 'Hodnik / stepenice');
  d.font(bold).fontSize(12).text('SPRAT (75 m²)', 440, 70);
  room(440, 90, 170, 130, 'Spavaća soba 1  5,0 x 4,0');
  room(610, 90, 170, 130, 'Spavaća soba 2  4,6 x 4,0');
  room(440, 220, 120, 90, 'Spavaća soba 3  3,6 x 3,0');
  room(560, 220, 100, 90, 'Kupatilo 2');
  room(660, 220, 120, 90, 'Stepenice');
  d.font(font).fontSize(10).text('Podrum ispod dela prizemlja (≈ 30 m², ne ulazi u površinu). Tavan neuređen.', 40, 330);
  d.font(bold).fontSize(12).text('Ukupna stambena površina: 150 m²', 40, 350);
  d.font(font).fontSize(9).text('Prozori: prizemlje PVC (2019), sprat stari drveni dupli prozori. Električno brojilo trofazno, razvodna tabla iz 1989.', 40, 372);
});

await write('izvod-katastar.pdf', { size: 'A5' }, (d) => {
  d.font(bold).fontSize(12).text('REPUBLIČKI GEODETSKI ZAVOD — IZVOD IZ LISTA NEPOKRETNOSTI', { align: 'center' });
  d.font(font).fontSize(8).text('(izmišljen dokument za demonstraciju, nije službena isprava)', { align: 'center' });
  d.moveDown();
  d.fontSize(10);
  for (const l of [
    'Katastarska opština: Kragujevac IV', 'Broj parcele: 4417/2', 'Površina parcele: 612 m²',
    'Objekat 1: porodična stambena zgrada, Vinogradska 14', 'Spratnost: Po+P+1', 'Godina izgradnje: 1989',
    'Korisna površina objekta: 132 m²', 'Način korišćenja: stambeni', 'Upisano pravo: svojina, obim udela 1/1', 'Tereti: nema upisanih tereta',
  ]) d.text(l);
  d.moveDown();
  d.fontSize(8).text('Napomena: dogradnja na spratu (oko 18 m²) nije upisana u katastar.');
});
console.log('ok');
