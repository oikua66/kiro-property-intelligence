import { inflateSync } from 'node:zlib';

/**
 * K-017 basic PDF text-layer reader, no dependency and no OCR. It reads FlateDecode/plain content streams and decodes
 * text with each font's ToUnicode map, or as single-byte text when there is none. Good enough for exported or
 * generated PDFs; scanned PDFs (images only), encrypted or unusual files give `no_text` / `unreadable`.
 * Text is untrusted data: it is only ever analysed, never executed or rendered as HTML.
 */
export type PdfTextStatus = 'extracted' | 'no_text' | 'unreadable';
export interface PdfText { status: PdfTextStatus; text: string; note?: string }

const MAX_OUT = 20_000;

interface PdfObj { dict: string; stream: Buffer | null }

function parseObjects(buf: Buffer): Map<number, PdfObj> {
  const s = buf.toString('latin1');
  const out = new Map<number, PdfObj>();
  const re = /(\d+)\s+(\d+)\s+obj\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    const start = m.index + m[0].length;
    const end = s.indexOf('endobj', start);
    if (end < 0) break;
    const body = s.slice(start, end);
    const si = body.search(/\bstream\r?\n/);
    let dict = body, stream: Buffer | null = null;
    if (si >= 0) {
      dict = body.slice(0, si);
      const dataStart = start + si + body.slice(si).match(/^stream\r?\n/)![0].length;
      const lenM = dict.match(/\/Length\s+(\d+)(?!\s+\d+\s+R)/);
      let dataEnd = lenM ? dataStart + Number(lenM[1]) : -1;
      if (dataEnd < 0 || dataEnd > end + m.index) dataEnd = s.lastIndexOf('endstream', end);
      stream = buf.subarray(dataStart, Math.max(dataStart, dataEnd));
      if (/\/FlateDecode/.test(dict)) {
        try { stream = inflateSync(stream); } catch { stream = null; }
      } else if (/\/Filter/.test(dict)) stream = null; // other filters (images, LZW, ...) are not text
    }
    out.set(Number(m[1]), { dict, stream });
    re.lastIndex = end;
  }
  return out;
}

type CMap = { bytes: number; map: Map<number, string> };

function hexToStr(h: string): string {
  const clean = h.replace(/\s+/g, '');
  let out = '';
  for (let i = 0; i + 4 <= clean.length; i += 4) out += String.fromCharCode(parseInt(clean.slice(i, i + 4), 16));
  if (clean.length % 4 === 2) out += String.fromCharCode(parseInt(clean.slice(-2), 16));
  return out;
}

function parseCMap(text: string): CMap {
  const map = new Map<number, string>();
  let bytes = 2;
  const cs = text.match(/begincodespacerange\s*<([0-9a-fA-F]+)>/);
  if (cs) bytes = cs[1].length / 2;
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const p of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F\s]+)>/g)) map.set(parseInt(p[1], 16), hexToStr(p[2]));
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const p of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F\s]+>|\[[^\]]*\])/g)) {
      const lo = parseInt(p[1], 16), hi = parseInt(p[2], 16);
      if (hi - lo > 5000) continue;
      if (p[3].startsWith('[')) {
        const items = [...p[3].matchAll(/<([0-9a-fA-F\s]+)>/g)].map((x) => hexToStr(x[1]));
        for (let c = lo; c <= hi && c - lo < items.length; c++) map.set(c, items[c - lo]);
      } else {
        const base = hexToStr(p[3].slice(1, -1));
        for (let c = lo; c <= hi; c++) map.set(c, base.slice(0, -1) + String.fromCharCode(base.charCodeAt(base.length - 1) + (c - lo)));
      }
    }
  }
  return { bytes, map };
}

// WinAnsiEncoding differs from Latin-1 only in 0x80–0x9F (e.g. 0x9A = š, 0x8A = Š, 0x9E = ž, 0x80 = €).
const WIN_ANSI_80 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const winAnsi = (b: Buffer) => [...b].map((c) => (c >= 0x80 && c <= 0x9f ? WIN_ANSI_80[c - 0x80] : String.fromCharCode(c))).join('');

function decode(raw: Buffer, cmap: CMap | null): string {
  if (!cmap) return winAnsi(raw);
  let out = '';
  for (let i = 0; i + cmap.bytes <= raw.length; i += cmap.bytes) {
    let code = 0;
    for (let k = 0; k < cmap.bytes; k++) code = code * 256 + raw[i + k];
    out += cmap.map.get(code) ?? '';
  }
  return out;
}

/** Content-stream tokenizer: strings, hex strings, names, numbers, arrays, operators. */
function* tokens(s: string): Generator<{ t: 'str' | 'hex' | 'name' | 'num' | 'op' | '[' | ']'; v: string | Buffer }> {
  let i = 0;
  while (i < s.length) {
    const c = s[i];
    if (/\s/.test(c)) { i++; continue; }
    if (c === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i++; continue; }
    if (c === '(') {
      let depth = 1, j = i + 1;
      const bytes: number[] = [];
      while (j < s.length && depth > 0) {
        const ch = s[j];
        if (ch === '\\') {
          const n = s[j + 1];
          const esc: Record<string, number> = { n: 10, r: 13, t: 9, b: 8, f: 12, '(': 40, ')': 41, '\\': 92 };
          if (n in esc) { bytes.push(esc[n]); j += 2; continue; }
          const oct = s.slice(j + 1, j + 4).match(/^[0-7]{1,3}/);
          if (oct) { bytes.push(parseInt(oct[0], 8) & 255); j += 1 + oct[0].length; continue; }
          j += 2; continue;
        }
        if (ch === '(') depth++;
        if (ch === ')') { depth--; if (!depth) break; }
        bytes.push(ch.charCodeAt(0) & 255);
        j++;
      }
      yield { t: 'str', v: Buffer.from(bytes) };
      i = j + 1; continue;
    }
    if (c === '<' && s[i + 1] !== '<') {
      const j = s.indexOf('>', i);
      if (j < 0) return;
      let h = s.slice(i + 1, j).replace(/\s+/g, '');
      if (h.length % 2) h += '0';
      yield { t: 'hex', v: Buffer.from(h, 'hex') };
      i = j + 1; continue;
    }
    if (c === '<' || c === '>') { i += 2; continue; } // dictionaries inside content (inline images, marked content)
    if (c === '[' || c === ']') { yield { t: c, v: c }; i++; continue; }
    if (c === '/') { const m = s.slice(i + 1).match(/^[^\s/[\]()<>{}%]*/)!; yield { t: 'name', v: m[0] }; i += 1 + m[0].length; continue; }
    const m = s.slice(i).match(/^[+-]?(\d+\.?\d*|\.\d+)/);
    if (m) { yield { t: 'num', v: m[0] }; i += m[0].length; continue; }
    const op = s.slice(i).match(/^[A-Za-z'"*]+/);
    if (op) {
      if (op[0] === 'BI') { const e = s.indexOf('EI', i); i = e < 0 ? s.length : e + 2; continue; } // skip inline image data
      yield { t: 'op', v: op[0] }; i += op[0].length; continue;
    }
    i++;
  }
}

function textOfContent(content: string, fonts: Map<string, CMap | null>): string {
  let font: CMap | null = null;
  let out = '';
  const stack: Array<{ t: string; v: string | Buffer }> = [];
  let arr: Array<{ t: string; v: string | Buffer }> | null = null;
  const show = (v: Buffer) => { out += decode(v, font); };
  for (const tok of tokens(content)) {
    if (tok.t === '[') { arr = []; continue; }
    if (tok.t === ']') { stack.push({ t: 'arr', v: '' }); (stack[stack.length - 1] as any).items = arr; arr = null; continue; }
    if (arr) { arr.push(tok); continue; }
    if (tok.t !== 'op') { stack.push(tok); continue; }
    const op = tok.v as string;
    if (op === 'Tf') { const name = stack[stack.length - 2]; font = name && name.t === 'name' ? fonts.get(name.v as string) ?? null : null; }
    else if (op === 'Tj' || op === "'" || op === '"') {
      if (op !== 'Tj') out += '\n';
      const s = stack[stack.length - 1];
      if (s && (s.t === 'str' || s.t === 'hex')) show(s.v as Buffer);
    } else if (op === 'TJ') {
      const a = stack[stack.length - 1] as any;
      for (const it of a?.items ?? []) {
        if (it.t === 'str' || it.t === 'hex') show(it.v);
        else if (it.t === 'num' && Number(it.v) < -200) out += ' ';
      }
    } else if (op === 'Td' || op === 'TD' || op === 'T*' || op === 'Tm' || op === 'ET') {
      if (!out.endsWith('\n')) out += op === 'Tm' && !out.length ? '' : '\n';
    }
    stack.length = 0;
    if (out.length > MAX_OUT * 2) break;
  }
  return out;
}

export function extractPdfText(bytes: Uint8Array): PdfText {
  const buf = Buffer.from(bytes);
  if (buf.subarray(0, 5).toString('latin1') !== '%PDF-') return { status: 'unreadable', text: '', note: 'not a PDF file' };
  const raw = buf.toString('latin1');
  if (/\/Encrypt\s/.test(raw)) return { status: 'unreadable', text: '', note: 'encrypted PDF' };
  let objs: Map<number, PdfObj>;
  try { objs = parseObjects(buf); } catch { return { status: 'unreadable', text: '', note: 'damaged PDF' }; }
  if (!objs.size) return { status: 'unreadable', text: '', note: 'no PDF objects found' };

  // font resource name -> ToUnicode map (null: single-byte text)
  const fontCMap = new Map<number, CMap | null>();
  for (const [num, o] of objs) {
    if (!/\/Type\s*\/Font\b/.test(o.dict)) continue;
    const ref = o.dict.match(/\/ToUnicode\s+(\d+)\s+\d+\s+R/);
    const cm = ref ? objs.get(Number(ref[1]))?.stream : null;
    fontCMap.set(num, cm ? parseCMap(cm.toString('latin1')) : null);
  }
  const fonts = new Map<string, CMap | null>();
  for (const o of objs.values()) {
    for (const block of o.dict.matchAll(/\/Font\s*<<([\s\S]*?)>>/g)) {
      for (const p of block[1].matchAll(/\/([^\s/<>]+)\s+(\d+)\s+\d+\s+R/g)) if (fontCMap.has(Number(p[2]))) fonts.set(p[1], fontCMap.get(Number(p[2]))!);
    }
  }
  let text = '';
  for (const o of objs.values()) {
    if (!o.stream || /\/Subtype\s*\/(Image|Type1C|CIDFontType0C|OpenType)|\/Length1|\/FontFile/.test(o.dict) || /\/Type\s*\/XRef/.test(o.dict)) continue;
    const content = o.stream.toString('latin1');
    if (!/\bBT\b/.test(content)) continue;
    text += textOfContent(content, fonts) + '\n';
    if (text.length > MAX_OUT * 2) break;
  }
  const clean = text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, MAX_OUT);
  if (!clean || clean.replace(/[^\p{L}\p{N}]/gu, '').length < 3) return { status: 'no_text', text: '', note: 'no text layer (scanned PDF?); text recognition is not supported' };
  return { status: 'extracted', text: clean, note: text.length > MAX_OUT ? 'text was shortened to 20 000 characters' : undefined };
}
