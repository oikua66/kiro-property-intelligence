import { test } from 'node:test';
import assert from 'node:assert/strict';
import PDFDocument from 'pdfkit';
import { extractPdfText } from '../../../modules/property-intake/pdf-text';

function pdf(build: (d: PDFKit.PDFDocument) => void, opts: PDFKit.PDFDocumentOptions = {}): Promise<Buffer> {
  return new Promise((res) => {
    const d = new PDFDocument({ size: 'A4', ...opts });
    const chunks: Buffer[] = [];
    d.on('data', (c) => chunks.push(c));
    d.on('end', () => res(Buffer.concat(chunks)));
    build(d);
    d.end();
  });
}

test('reads the text layer of a PDF with a standard font (synthetic document)', async () => {
  const b = await pdf((d) => { d.font('Helvetica').text('Cadastre extract (fictional): family house, area 142 m2, plot 450 m2.'); d.text('Registered.'); });
  const r = extractPdfText(b);
  assert.equal(r.status, 'extracted');
  assert.match(r.text, /family house, area 142 m2, plot 450 m2/);
  assert.match(r.text, /Registered/);
});

test('reads Serbian/Cyrillic text through the embedded font ToUnicode map', async () => {
  const font = require.resolve('dejavu-fonts-ttf/ttf/DejaVuSans.ttf');
  const b = await pdf((d) => { d.font(font).text('Izvod (fiktivan): stan br. 12, površina 54 m2. Изградња 1978.'); });
  const r = extractPdfText(b);
  assert.equal(r.status, 'extracted');
  assert.match(r.text, /površina 54 m2/);
  assert.match(r.text, /Изградња 1978/);
});

test('scanned-like PDF without text, damaged and non-PDF input are reported honestly', async () => {
  const empty = await pdf((d) => { d.rect(10, 10, 100, 100).fill('#888'); });
  assert.equal(extractPdfText(empty).status, 'no_text');
  assert.equal(extractPdfText(Buffer.from('%PDF-1.4 garbage')).status, 'unreadable');
  assert.equal(extractPdfText(Buffer.from('hello')).status, 'unreadable');
});
