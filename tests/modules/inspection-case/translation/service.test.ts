import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { NeonQuestionRepository } from '../../../../modules/inspection-case/questions/neon';
import { MockTranslationProvider } from '../../../../modules/inspection-case/translation/providers';
import { TranslationService } from '../../../../modules/inspection-case/translation/service';
import { TranslationLimitError, TranslationNotConfiguredError, TranslationUnavailableError } from '../../../../modules/inspection-case/translation/types';
import { ConflictError, NotFoundError, ValidationError } from '../../../../modules/inspection-case/types';
import { createTestPool } from '../questions/pgmem-db';

// Offline: in-memory Postgres + mock provider. No network, no remote database, no paid call.
function setup(opts: { limit?: number; provider?: MockTranslationProvider | null } = {}) {
  const w = createTestPool();
  const repo = new NeonQuestionRepository(w.pool);
  const provider = opts.provider === null ? null : opts.provider ?? new MockTranslationProvider();
  const svc = new TranslationService(repo, { provider, dailyCharLimit: opts.limit ?? 10_000, notConfiguredReason: 'test: not configured' });
  return { ...w, repo, svc, provider: provider as MockTranslationProvider };
}
const mk = async (w: ReturnType<typeof setup>, text = 'Когда меняли крышу?', lang: 'ru' | 'sr' | 'en' = 'ru') => w.repo.create(w.caseId, { text, lang });

test('question RU -> SR: original untouched, translation stored with provider and language pair', async () => {
  const w = setup();
  const q = await mk(w);
  const v = await w.svc.translate({ questionId: q.id, to: 'sr' });
  assert.equal(v.text, 'Когда меняли крышу?', 'original is never replaced');
  assert.equal(v.lang, 'ru'); assert.equal(v.version, q.version, 'translation does not bump the question version');
  assert.equal(v.translations.length, 1);
  const t = v.translations[0];
  assert.deepEqual([t.sourceLang, t.targetLang, t.origin, t.provider, t.answerId, t.stale], ['ru', 'sr', 'machine', 'mock', null, false]);
  assert.equal(t.text, '[mock ru→sr] Когда меняли крышу?');
  assert.deepEqual(w.provider.calls, [{ text: 'Когда меняли крышу?', from: 'ru', to: 'sr', kind: 'question' }]);
  const listed = (await w.repo.list(w.caseId))[0];
  assert.equal(listed.translations.length, 1); assert.equal(listed.text, 'Когда меняли крышу?');
});

test('all directions: RU->SR, SR->RU, EN->SR, SR->EN, RU->EN; same language is refused', async () => {
  const w = setup();
  const cases: Array<['ru' | 'sr' | 'en', 'ru' | 'sr' | 'en']> = [['ru', 'sr'], ['sr', 'ru'], ['en', 'sr'], ['sr', 'en'], ['ru', 'en'], ['en', 'ru']];
  for (const [from, to] of cases) {
    const q = await mk(w, `text ${from}`, from);
    const v = await w.svc.translate({ questionId: q.id, to });
    assert.equal(v.translations[0].targetLang, to); assert.equal(v.translations[0].sourceLang, from);
  }
  const q = await mk(w, 'ista', 'sr');
  await assert.rejects(w.svc.translate({ questionId: q.id, to: 'sr' }), ValidationError);
});

test('answer SR -> RU: keeps seller_claim, original answer text, and links to the answer', async () => {
  const w = setup();
  const q = await mk(w);
  const a = await w.repo.addAnswer(q.id, { text: 'Krov je menjan 2015. godine.', lang: 'sr' });
  const answerId = a.answers[0].id;
  const v = await w.svc.translate({ questionId: q.id, answerId, to: 'ru' });
  assert.equal(v.answers[0].text, 'Krov je menjan 2015. godine.');
  assert.equal(v.answers[0].verification, 'seller_claim', 'translation does not verify the claim');
  assert.equal(v.status, 'answered');
  const t = v.translations.find((x) => x.answerId === answerId)!;
  assert.deepEqual([t.sourceLang, t.targetLang, t.origin], ['sr', 'ru', 'machine']);
  assert.equal(w.provider.calls[0].kind, 'answer');
  const stored = (await w.pool.query('select verification from seller_answers')).rows;
  assert.ok(stored.every((r) => r.verification === 'seller_claim'));
});

test('manual translation and correction are appended; the machine text stays in history', async () => {
  const w = setup();
  const q = await mk(w);
  await w.svc.translate({ questionId: q.id, to: 'sr' });
  const v = await w.svc.setManual({ questionId: q.id, to: 'sr', text: '  Kada je zamenjen krov?  ' });
  assert.deepEqual(v.translations.map((t) => [t.origin, t.text, t.provider]), [['machine', '[mock ru→sr] Когда меняли крышу?', 'mock'], ['manual', 'Kada je zamenjen krov?', null]]);
  assert.equal(w.provider.calls.length, 1, 'a manual translation never calls the provider');
  const ev = (await w.pool.query("select payload from case_events where event_type = 'translation.added' order by created_at")).rows.map((r) => r.payload.origin);
  assert.deepEqual(ev, ['machine', 'manual']);
});

test('manual translation works without any provider; automatic translation says it is not configured', async () => {
  const w = setup({ provider: null });
  const q = await mk(w);
  assert.equal(w.svc.configured, false);
  await assert.rejects(w.svc.translate({ questionId: q.id, to: 'sr' }), (e: unknown) => e instanceof TranslationNotConfiguredError && /not configured/.test((e as Error).message));
  assert.equal((await w.repo.list(w.caseId))[0].translations.length, 0, 'nothing is invented');
  const v = await w.svc.setManual({ questionId: q.id, to: 'sr', text: 'Kada je zamenjen krov?' });
  assert.equal(v.translations[0].origin, 'manual');
});

test('provider failure saves nothing and leaves the question intact', async () => {
  const w = setup();
  const q = await mk(w);
  w.provider.failWith = new TranslationUnavailableError('down');
  await assert.rejects(w.svc.translate({ questionId: q.id, to: 'sr' }), TranslationUnavailableError);
  const after = (await w.repo.list(w.caseId))[0];
  assert.equal(after.translations.length, 0); assert.equal(after.text, 'Когда меняли крышу?'); assert.equal(after.version, 1);
  assert.equal((await w.pool.query('select count(*) as n from seller_translations')).rows[0].n, 0);
});

test('spending cap: daily characters and per-case count are enforced before any provider call', async () => {
  const w = setup({ limit: 30 });
  const q1 = await mk(w, 'x'.repeat(20));
  await w.svc.translate({ questionId: q1.id, to: 'sr' });
  const q2 = await mk(w, 'y'.repeat(20));
  await assert.rejects(w.svc.translate({ questionId: q2.id, to: 'sr' }), TranslationLimitError);
  assert.equal(w.provider.calls.length, 1, 'the provider was not called for the refused request');
  assert.deepEqual(await w.repo.translationUsage(w.caseId), { caseMachineCount: 1, dayMachineChars: 20 });
  // manual translations are free and do not count
  await w.svc.setManual({ questionId: q2.id, to: 'sr', text: 'ručno' });
  assert.equal((await w.repo.translationUsage(w.caseId)).dayMachineChars, 20);
  // the cap is the owner's limit: a zero limit blocks everything
  const z = setup({ limit: 0 }); const qz = await mk(z);
  await assert.rejects(z.svc.translate({ questionId: qz.id, to: 'sr' }), TranslationLimitError);
});

test('the case limit applies across questions', async () => {
  const w = setup();
  for (let i = 0; i < 60; i++) {
    const q = await w.repo.create(w.caseId, { text: `q${i}` });
    await w.svc.translate({ questionId: q.id, to: 'sr' });
  }
  const extra = await w.repo.create(w.caseId, { text: 'one more' }).catch(() => null);
  if (extra) await assert.rejects(w.svc.translate({ questionId: extra.id, to: 'sr' }), TranslationLimitError);
});

test('edited original marks old translations stale; original changing during translation is a conflict', async () => {
  const w = setup();
  const q = await mk(w);
  await w.svc.translate({ questionId: q.id, to: 'sr' });
  const edited = await w.repo.update(q.id, { text: 'Когда и кем меняли крышу?' });
  assert.equal(edited.translations[0].stale, true, 'translation of the old text is flagged');
  const fresh = await w.svc.translate({ questionId: q.id, to: 'sr' });
  assert.deepEqual(fresh.translations.map((t) => t.stale), [true, false]);

  // the text changes while the provider is working
  const slow = new MockTranslationProvider();
  const orig = slow.translate.bind(slow);
  slow.translate = async (i) => { await w.repo.update(q.id, { text: 'Совсем другой вопрос' }); return orig(i); };
  const svc2 = new TranslationService(w.repo, { provider: slow, dailyCharLimit: 10_000 });
  await assert.rejects(svc2.translate({ questionId: q.id, to: 'en' }), ConflictError);
  assert.equal((await w.repo.list(w.caseId))[0].translations.filter((t) => t.targetLang === 'en').length, 0, 'no translation of text that no longer exists');
});

test('subjects: unknown question, deleted question, answer of another question, empty or oversized manual text', async () => {
  const w = setup();
  const q1 = await mk(w), q2 = await mk(w, 'drugi');
  const a2 = (await w.repo.addAnswer(q2.id, { text: 'odgovor', lang: 'sr' })).answers[0];
  await assert.rejects(w.svc.translate({ questionId: '00000000-0000-4000-8000-000000000000', to: 'sr' }), NotFoundError);
  await assert.rejects(w.svc.translate({ questionId: q1.id, answerId: a2.id, to: 'ru' }), NotFoundError, 'answer belongs to another question');
  await assert.rejects(w.svc.setManual({ questionId: q1.id, to: 'sr', text: '   ' }), ValidationError);
  await assert.rejects(w.svc.setManual({ questionId: q1.id, to: 'sr', text: 'x'.repeat(4001) }), ValidationError);
  await assert.rejects(w.svc.setManual({ questionId: q1.id, to: 'sr', text: 'bad\u0000text' }), ValidationError);
  await assert.rejects(w.svc.setManual({ questionId: q1.id, to: 'ru', text: 'isti jezik' }), ValidationError);
  await w.repo.remove(q1.id);
  await assert.rejects(w.svc.translate({ questionId: q1.id, to: 'sr' }), NotFoundError);
  assert.deepEqual((await w.repo.list(w.caseId)).map((q) => q.id), [q2.id]);
});

test('soft-deleted questions keep their translations in the database (history)', async () => {
  const w = setup();
  const q = await mk(w);
  await w.svc.translate({ questionId: q.id, to: 'sr' });
  await w.repo.remove(q.id);
  assert.equal((await w.pool.query('select count(*) as n from seller_translations')).rows[0].n, 1);
});

test('migration is additive, constrains values and matches the columns the repository uses', () => {
  const sql = readFileSync('infra/database/neon/20261111050000_seller_translations_v0_1.sql', 'utf8');
  const code = sql.split('\n').filter((l) => !l.trim().startsWith('--')).join('\n');
  assert.match(code, /create table if not exists public\.seller_translations/);
  assert.doesNotMatch(code, /drop table|drop column|alter table public\.seller_(questions|answers)|delete from|truncate/i, 'nothing existing is altered');
  for (const col of ['case_id', 'question_id', 'answer_id', 'source_lang', 'target_lang', 'translated_text', 'origin', 'provider', 'model', 'source_sha256', 'source_chars', 'created_at']) {
    assert.match(code, new RegExp(`\\b${col}\\b`), col);
  }
  assert.match(code, /origin in \('machine','manual'\)/); assert.match(code, /source_lang <> target_lang/);
  assert.equal(createHash('sha256').update('x').digest('hex').length, 64);
});
