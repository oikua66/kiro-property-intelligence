import { createHash } from 'node:crypto';
import { deflateSync } from 'node:zlib';
import { generateAdaptiveChecklist } from '../../modules/inspection-case/checklist-rules';
import type { CaseAggregate, CaseChecklistItem, InspectionEvidence } from '../../modules/inspection-case/types';
import type { SellerQuestionView } from '../../modules/inspection-case/questions/types';
import { IntakeService } from '../../modules/property-intake';
import type { FreeOverview } from '../../modules/property-intake/types';
import { DEMO_APARTMENT, DEMO_HOUSE } from '../intake/demo-properties';

/**
 * FICTIONAL demo visits for tests and examples. Built from the real K-009 intake output and the real adaptive
 * checklist; only the visit notes, statuses, seller answers and synthetic test images are invented here.
 */

/** Synthetic PNG (simple stripes + a frame). Labelled as a test image; not a photo of any real place. */
export function syntheticPng(w = 240, h = 160, hue = 0): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
  const crc = (b: Buffer) => { let c = 0xffffffff; for (const x of b) c = crcTable[(c ^ x) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const chunk = (type: string, data: Buffer) => { const t = Buffer.from(type); const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(Buffer.concat([t, data]))); return Buffer.concat([len, t, data, cr]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      const frame = x < 4 || y < 4 || x >= w - 4 || y >= h - 4;
      const stripe = ((x + y + hue) >> 4) & 1;
      raw[o] = frame ? 43 : stripe ? 214 : 190; raw[o + 1] = frame ? 47 : stripe ? 205 : 180; raw[o + 2] = frame ? 54 : stripe ? 188 : 160 + (hue % 60);
    }
  }
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

const sha = (b: Buffer) => createHash('sha256').update(b).digest('hex');
const uuid = (n: number, tag: number) => `${String(tag).padStart(8, '0')}-0000-4000-8000-${String(n).padStart(12, '0')}`;

export interface DemoVisit {
  aggregate: CaseAggregate;
  overview: FreeOverview;
  questions: SellerQuestionView[];
  photos: Map<string, Buffer>;   // evidence id -> stored bytes
}

type Visit = Record<string, { status: CaseChecklistItem['status']; comment?: string; photos?: number }>;

const APARTMENT_VISIT: Visit = {
  'apt-top-floor': { status: 'attention', comment: 'Grey stain about the size of a hand on the ceiling near the outer wall. Dry to touch today.', photos: 2 },
  'interior-moisture': { status: 'attention', comment: 'Musty smell in the bathroom corner.' },
  'win-doors': { status: 'ok', comment: 'PVC windows open and close; seals look fine.' },
  'apt-common': { status: 'ok' },
  'elec-panel': { status: 'not_applicable', comment: 'Panel is locked; the seller had no key.' },
  'heat-distribution': { status: 'ok', comment: 'Radiators warm in all rooms at the time of the visit.' },
};
const HOUSE_VISIT: Visit = {
  'house-basement': { status: 'attention', comment: 'Damp line about 40 cm high on the north wall, white salt marks, musty smell.', photos: 1 },
  'found-damp': { status: 'attention', comment: 'Same white marks on the outside plinth, north side.' },
  'site-drainage': { status: 'ok', comment: 'No standing water seen today after dry weather.' },
  'heat-source': { status: 'ok', comment: 'Boiler label seen; no service record shown.' },
  'attic': { status: 'not_applicable', comment: 'No safe access to the attic hatch.' },
  'walls-facade': { status: 'ok' },
};

async function demo(kind: 'apartment' | 'house'): Promise<DemoVisit> {
  const now = new Date('2026-11-18T09:00:00Z');
  const intake = await new IntakeService(undefined, () => now).analyze(kind === 'apartment' ? DEMO_APARTMENT : DEMO_HOUSE);
  const profile = intake.profile!;
  const tag = kind === 'apartment' ? 1 : 2;
  const caseId = uuid(0, tag), sessionId = uuid(1, tag);
  const visit = kind === 'apartment' ? APARTMENT_VISIT : HOUSE_VISIT;
  const photos = new Map<string, Buffer>();
  const evidence: InspectionEvidence[] = [];
  let pn = 100;
  const checklist: CaseChecklistItem[] = generateAdaptiveChecklist(profile).map((d, i) => {
    const v = visit[d.code];
    const item: CaseChecklistItem = {
      id: uuid(10 + i, tag), caseId, sessionId, code: d.code, section: d.element, title: d.title.ru, guidance: d.guidance.ru,
      element: d.element, titleI18n: d.title, guidanceI18n: d.guidance, basis: d.basis, sourceRule: 'adaptive-v0.1',
      status: v?.status ?? 'not_checked', comment: v?.comment ?? '', updatedAt: v ? `2026-11-18T10:${String(10 + i).padStart(2, '0')}:00.000Z` : '2026-11-18T09:00:00.000Z',
    };
    for (let k = 0; k < (v?.photos ?? 0); k++) {
      const id = uuid(pn++, tag);
      const bytes = syntheticPng(240, 160, i * 7 + k * 13);
      photos.set(id, bytes);
      evidence.push({ id, caseId, itemId: item.id, kind: 'photo', mimeType: 'image/png', sizeBytes: bytes.length, sha256: sha(bytes), capturedAt: `2026-11-18T10:${String(20 + k).padStart(2, '0')}:00.000Z`, status: 'stored' });
    }
    return item;
  });
  const q = (n: number, text: string, lang: 'ru' | 'sr' | 'en', status: SellerQuestionView['status'], answer?: string, sr?: string): SellerQuestionView => ({
    id: uuid(200 + n, tag), caseId, itemId: null, text, lang, priority: 'normal', status, version: 1, createdAt: '2026-11-18T09:30:00.000Z', updatedAt: '2026-11-18T09:30:00.000Z',
    answers: answer ? [{ id: uuid(300 + n, tag), questionId: uuid(200 + n, tag), text: answer, lang: 'sr', source: 'typed', verification: 'seller_claim', createdAt: '2026-11-18T11:00:00.000Z' }] : [],
    translations: sr ? [{ id: uuid(400 + n, tag), answerId: null, sourceLang: lang, targetLang: 'sr', text: sr, origin: 'manual', provider: null, createdAt: '2026-11-18T09:31:00.000Z', stale: false }] : [],
  });
  const questions = kind === 'apartment'
    ? [q(1, 'When was the building roof last repaired?', 'en', 'answered', 'Krov zgrade je popravljan 2017, nemam papire.', 'Kada je krov zgrade poslednji put popravljan?'),
      q(2, 'Is there a repair fund in the building?', 'en', 'open')]
    : [q(1, 'When exactly was the roof replaced: 2009 or 2015?', 'en', 'answered', 'Mislim 2009, a oluci kasnije.', 'Kada je tačno zamenjen krov: 2009. ili 2015?'),
      q(2, 'Has the basement ever had water on the floor?', 'en', 'no_answer')];
  const aggregate: CaseAggregate = {
    case: { id: caseId, propertyId: uuid(9, tag), status: 'in_inspection', lang: 'en', profile, version: 1, createdAt: '2026-11-18T09:00:00.000Z', updatedAt: '2026-11-18T09:00:00.000Z' },
    propertyRecord: null,
    sessions: [{ id: sessionId, caseId, status: 'active', lang: 'en', startedAt: '2026-11-18T10:00:00.000Z', endedAt: null }],
    checklist, evidence, events: [],
  };
  return { aggregate, overview: intake.overview, questions, photos };
}

export const demoApartmentVisit = () => demo('apartment');
export const demoHouseVisit = () => demo('house');
