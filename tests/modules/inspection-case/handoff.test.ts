import test from 'node:test';
import assert from 'node:assert/strict';
import { claimHandoff, issueHandoff, openToken, sealToken } from '../../../modules/inspection-case/handoff';
import type { CaseRepository } from '../../../modules/inspection-case/types';

const CASE = '11111111-2222-4333-8444-555555555555';
function fakeRepo() {
  const events: Array<{ id: string; caseId: string; eventType: string; payload: Record<string, unknown>; createdAt: string }> = [];
  const repo = {
    countEvents: async (_c: string, t: string) => events.filter((e) => e.eventType === t).length,
    appendEvent: async (c: string, t: string, p: Record<string, unknown>) => { events.push({ id: String(events.length), caseId: c, eventType: t, payload: p, createdAt: '' }); },
    getCase: async (c: string) => (c === CASE ? { case: { id: CASE, lang: 'ru' }, events: [...events] } : null),
  } as unknown as CaseRepository;
  return { repo, events };
}

test('K-028: the token is sealed, not stored in the clear, and opens only with the same server secret', () => {
  const sealed = sealToken('server-secret', 'case-token-abc');
  assert.ok(!sealed.includes('case-token-abc'));
  assert.equal(openToken('server-secret', sealed), 'case-token-abc');
  assert.equal(openToken('other-secret', sealed), null);
  assert.equal(openToken('server-secret', sealed.slice(0, -4) + 'AAAA'), null);
});

test('K-028: a code opens the same case once; a second use, a wrong code and an expired code are refused', async () => {
  const { repo, events } = fakeRepo();
  const issued = await issueHandoff(repo, 'server-secret', CASE, 'case-token-abc');
  assert.ok(issued && issued.code.startsWith(CASE + '.'));
  assert.ok(!JSON.stringify(events).includes('case-token-abc'), 'the token is never written in the clear');
  assert.equal(await claimHandoff(repo, 'server-secret', CASE + '.AAAAAAAAAAAAAAAAAAAAAA'), null, 'wrong code');
  assert.equal(await claimHandoff(repo, 'server-secret', 'not a code'), null);
  const got = await claimHandoff(repo, 'server-secret', issued!.code);
  assert.deepEqual(got, { caseId: CASE, token: 'case-token-abc', lang: 'ru' });
  assert.equal(await claimHandoff(repo, 'server-secret', issued!.code), null, 'a code works once');
  // expiry
  const second = await issueHandoff(repo, 'server-secret', CASE, 'case-token-abc');
  events.find((e) => e.eventType === 'handoff.issued' && e.payload.hash !== events[0].payload.hash)!.payload.exp = Date.now() - 1;
  assert.equal(await claimHandoff(repo, 'server-secret', second!.code), null, 'expired');
});
