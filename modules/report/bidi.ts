// K-018 rework: minimal bidirectional text layout for the Hebrew PDF (pdfkit has no bidi algorithm).
// Implements the parts of the Unicode Bidirectional Algorithm (UAX #9) the protocol needs, for one line of text:
//  - classes: R (Hebrew), L (other letters), EN (digits, with separators/terminators joined into numbers), N (neutral);
//  - FSI…PDI isolates (U+2068/U+2069) keep their content in one run with the direction of its first strong character;
//  - neutrals between two same-direction runs take that direction (EN counts as R, rule N1), others take the base;
//  - levels: R = 1, L/EN = 2 inside an RTL paragraph; reordering = reverse at level 2, then the whole line (L2);
//  - mirrored characters inside RTL runs are swapped (L4).
// Output is a list of runs in VISUAL order (left to right). An RTL run is returned in logical order with mirroring
// applied, flagged `rtl: true`: fontkit lays out a run whose first strong script is Hebrew right-to-left by itself
// (verified: DejaVu Sans, fontkit 2). A run without Hebrew letters is reversed here, because fontkit would not do it.
export interface VisualRun { text: string; rtl: boolean }

const HEB = /[\u0590-\u05FF\uFB1D-\uFB4F]/;
const LETTER = /\p{L}/u;
const DIGIT = /[0-9\u00B2\u00B3\u00B9\u0660-\u0669]/;
const NUM_SEP = /[.,:/\u2212+-]/; // ES/CS between digits
const NUM_TERM = /[%°€$£#\u2030]/;
const MIRROR: Record<string, string> = { '(': ')', ')': '(', '[': ']', ']': '[', '{': '}', '}': '{', '<': '>', '>': '<', '«': '»', '»': '«', '‹': '›', '›': '‹' };
const FSI = '\u2068', PDI = '\u2069';

type Cls = 'R' | 'L' | 'EN' | 'N';

/** Strips isolate controls (the PDF font has no glyph for them). */
export function stripControls(s: string): string { return s.replace(/[\u2066-\u2069\u200E\u200F\u202A-\u202E]/g, ''); }

export function hasRtl(s: string): boolean { return HEB.test(s); }

function classify(ch: string): Cls {
  if (HEB.test(ch)) return 'R';
  if (DIGIT.test(ch)) return 'EN';
  if (LETTER.test(ch)) return 'L';
  return 'N';
}

interface Unit { text: string; cls: Cls } // a character, or a whole isolate treated as one strong unit

function units(line: string): Unit[] {
  const out: Unit[] = [];
  const chars = [...line];
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch === FSI) {
      let depth = 1, j = i + 1, body = '';
      for (; j < chars.length; j++) { if (chars[j] === FSI) depth++; else if (chars[j] === PDI && --depth === 0) break; body += chars[j]; }
      const inner = stripControls(body);
      i = j;
      // LTR data without Hebrew (names, e-mails, ids, Latin quotes, numbers) is one LTR unit: its spaces and
      // punctuation stay inside it. Content with Hebrew is laid out character by character in the paragraph.
      if (!HEB.test(inner) && /[\p{L}0-9]/u.test(inner)) { out.push({ text: inner, cls: 'L' }); continue; }
      for (const c of inner) out.push({ text: c, cls: classify(c) });
      continue;
    }
    if (ch === PDI || /[\u2066\u2067\u200E\u200F\u202A-\u202E]/.test(ch)) continue;
    out.push({ text: ch, cls: classify(ch) });
  }
  // W7: a number after Latin text (nearest preceding strong character is L) belongs to that Latin text
  let lastStrong: Cls = 'R';
  for (const u of out) { if (u.cls === 'R' || u.cls === 'L') lastStrong = u.cls; else if (u.cls === 'EN' && lastStrong === 'L') u.cls = 'L'; }
  // W4/W5: separators between digits and terminators next to numbers become part of the number
  for (let i = 0; i < out.length; i++) {
    const u = out[i];
    if (u.cls !== 'N') continue;
    if (NUM_SEP.test(u.text) && out[i - 1]?.cls === 'EN' && out[i + 1]?.cls === 'EN') u.cls = 'EN';
    else if (NUM_TERM.test(u.text) && (out[i - 1]?.cls === 'EN' || out[i + 1]?.cls === 'EN')) u.cls = 'EN';
  }
  return out;
}

/** Visual runs of one line in an RTL (base level 1) paragraph. */
export function visualRunsRtl(line: string): VisualRun[] {
  const us = units(line);
  // N1/N2: resolve neutrals. EN counts as R for this rule.
  const dirOf = (c: Cls): 'R' | 'L' | null => (c === 'R' || c === 'EN' ? 'R' : c === 'L' ? 'L' : null);
  const level: number[] = us.map((u) => (u.cls === 'R' ? 1 : u.cls === 'L' || u.cls === 'EN' ? 2 : -1));
  for (let i = 0; i < us.length; i++) {
    if (level[i] !== -1) continue;
    let j = i; while (j < us.length && level[j] === -1) j++;
    const before = i > 0 ? dirOf(us[i - 1].cls) : 'R';
    const after = j < us.length ? dirOf(us[j].cls) : 'R';
    const lv = before === 'L' && after === 'L' ? 2 : 1;
    for (let k = i; k < j; k++) level[k] = lv;
    i = j - 1;
  }
  // group into runs of equal level (logical order)
  const runs: Array<{ text: string; level: number; units: Unit[] }> = [];
  us.forEach((u, i) => {
    const last = runs[runs.length - 1];
    if (last && last.level === level[i]) { last.text += u.text; last.units.push(u); }
    else runs.push({ text: u.text, level: level[i], units: [u] });
  });
  // L2: the whole line is reversed (level 1); level-2 runs keep their inner order.
  // pdfkit lays out text word by word (its layout cache), so an RTL run is split here into words and spaces in
  // visual order: each Hebrew word is reversed by fontkit itself, each neutral token is reversed here.
  return runs.reverse().flatMap((r): VisualRun[] => {
    if (r.level === 2) return [{ text: r.text, rtl: false }];
    const mirrored = [...r.text].map((c) => MIRROR[c] ?? c).join('');
    return mirrored.split(/(\s+)/).filter(Boolean).reverse()
      .map((tok) => (HEB.test(tok) ? { text: tok, rtl: true } : { text: [...tok].reverse().join(''), rtl: false }));
  });
}
