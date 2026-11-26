// K-028: continue on the phone. The desktop asks for a one-time code; the phone exchanges it for the access of THE SAME case
// (no new case, no new analysis). The case access token is sealed with a key derived from the server secret and kept in a case
// event; the code is single-use and expires after 15 minutes. The server token never leaves the server.
import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { CaseRepository } from './types';

export const HANDOFF_TTL_MS = 15 * 60_000;
export const HANDOFF_PER_CASE = 20;

const key = (secret: string): Buffer => createHash('sha256').update(`handoff:${secret}`).digest();
const h = (s: string): string => createHash('sha256').update(s).digest('hex');

export function sealToken(secret: string, token: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', key(secret), iv);
  const ct = Buffer.concat([c.update(token, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), ct]).toString('base64url');
}

export function openToken(secret: string, sealed: string): string | null {
  try {
    const b = Buffer.from(sealed, 'base64url');
    const d = createDecipheriv('aes-256-gcm', key(secret), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
  } catch { return null; }
}

/** Issue a code for a case the caller can already access with its own token. */
export async function issueHandoff(repo: CaseRepository, secret: string, caseId: string, caseToken: string, lang?: string): Promise<{ code: string } | null> {
  if (!repo.countEvents) return null;
  if ((await repo.countEvents(caseId, 'handoff.issued')) >= HANDOFF_PER_CASE) return null;
  const part = randomBytes(16).toString('base64url');
  await repo.appendEvent(caseId, 'handoff.issued', { hash: h(part), sealed: sealToken(secret, caseToken), exp: Date.now() + HANDOFF_TTL_MS, ...(lang && /^(ru|en|he|sr-(lat|cyr))$/.test(lang) ? { lang } : {}) });
  return { code: `${caseId}.${part}` };
}

/** Exchange a code for the case access. A code works once; an unknown, expired or used code answers null. */
export async function claimHandoff(repo: CaseRepository, secret: string, code: string): Promise<{ caseId: string; token: string; lang: string } | null> {
  const m = /^([0-9a-f-]{36})\.([A-Za-z0-9_-]{16,40})$/.exec(String(code ?? ''));
  if (!m) return null;
  const [, caseId, part] = m;
  const agg = await repo.getCase(caseId);
  if (!agg) return null;
  const hash = h(part);
  const issued = agg.events.find((e) => e.eventType === 'handoff.issued' && typeof e.payload.hash === 'string' && timingSafeEqual(Buffer.from(String(e.payload.hash)), Buffer.from(hash)));
  if (!issued || Number(issued.payload.exp) < Date.now()) return null;
  if (agg.events.some((e) => e.eventType === 'handoff.used' && e.payload.hash === hash)) return null;
  await repo.appendEvent(caseId, 'handoff.used', { hash });
  // two phones at the same moment: only the first recorded use wins
  const again = await repo.getCase(caseId);
  const uses = (again?.events ?? []).filter((e) => e.eventType === 'handoff.used' && e.payload.hash === hash);
  if (uses.length !== 1) return null;
  const token = openToken(secret, String(issued.payload.sealed));
  return token ? { caseId, token, lang: typeof issued.payload.lang === 'string' ? issued.payload.lang : agg.case.lang } : null;
}
