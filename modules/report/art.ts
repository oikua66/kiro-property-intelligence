// K-037: the characters in the report. HTML shows the approved SVG as is (data URI); the PDF draws the same SVG shapes with
// pdfkit (the files use only path, circle, ellipse and rect with fill/stroke attributes), so nothing is redrawn by hand.
import type PDFDocument from 'pdfkit';
import { ART } from './art-data';

export type ArtKey = keyof typeof ART;
export const artDataUri = (k: ArtKey): string => `data:image/svg+xml;base64,${Buffer.from(ART[k], 'utf8').toString('base64')}`;

const attr = (s: string, name: string): string | null => { const m = new RegExp(`\\s${name}="([^"]*)"`).exec(s); return m ? m[1] : null; };
const num = (s: string, name: string, d = 0): number => { const v = attr(s, name); const n = v === null ? NaN : Number(v); return Number.isFinite(n) ? n : d; };

/** Draws an SVG character into the box (x, y, w, h), keeping its proportions. */
export function drawArt(doc: InstanceType<typeof PDFDocument>, k: ArtKey, x: number, y: number, w: number, h: number): void {
  const svg = ART[k];
  const vb = (attr(svg.slice(svg.indexOf('<svg')), 'viewBox') ?? '0 0 200 226').split(/\s+/).map(Number);
  const sc = Math.min(w / vb[2], h / vb[3]);
  doc.save();
  doc.translate(x + (w - vb[2] * sc) / 2, y + (h - vb[3] * sc) / 2).scale(sc).translate(-vb[0], -vb[1]);
  const re = /<(path|circle|ellipse|rect)\b([^>]*)\/?>/g; let m: RegExpExecArray | null;
  while ((m = re.exec(svg))) {
    const [, tag, a] = m;
    const fill = attr(a, 'fill') ?? '#000000', stroke = attr(a, 'stroke');
    const sw = num(a, 'stroke-width', 1), fo = num(a, 'fill-opacity', 1);
    if (tag === 'path') doc.path(attr(a, 'd') ?? '');
    else if (tag === 'circle') doc.circle(num(a, 'cx'), num(a, 'cy'), num(a, 'r'));
    else if (tag === 'ellipse') doc.ellipse(num(a, 'cx'), num(a, 'cy'), num(a, 'rx'), num(a, 'ry'));
    else { const rx = num(a, 'rx'); if (rx > 0) doc.roundedRect(num(a, 'x'), num(a, 'y'), num(a, 'width'), num(a, 'height'), rx); else doc.rect(num(a, 'x'), num(a, 'y'), num(a, 'width'), num(a, 'height')); }
    doc.lineWidth(sw).lineCap((attr(a, 'stroke-linecap') as 'round' | 'butt' | 'square') ?? 'butt').lineJoin((attr(a, 'stroke-linejoin') as 'round' | 'miter' | 'bevel') ?? 'miter');
    const hasFill = fill !== 'none', hasStroke = !!stroke && stroke !== 'none';
    if (hasFill) doc.fillOpacity(fo);
    if (hasFill && hasStroke) doc.fillAndStroke(fill, stroke!);
    else if (hasFill) doc.fill(fill);
    else if (hasStroke) doc.stroke(stroke!);
    doc.fillOpacity(1);
  }
  doc.restore();
}
