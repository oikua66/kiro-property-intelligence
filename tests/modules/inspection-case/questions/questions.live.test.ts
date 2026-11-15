import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { assertTestBranch } from '../../../../scripts/neon-guard';
import { createNeonPool, NeonPropertyMemoryRepository } from '../../../../modules/storage/neon';
import { NeonCaseRepository, createCaseHandler } from '../../../../modules/inspection-case';
import { NeonQuestionRepository, createQuestionsHandler } from '../../../../modules/inspection-case/questions';
import { profile } from '../profile.test';

// Live scenario on the real Neon `development` branch (endpoint + branch are verified by the guarded pool).
// Only cases created by THIS run are touched and removed.
const live = process.env.K002_DATABASE_URL && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';
const ADMIN = 'questions-live-server-token';

test('seller questions on Neon development: lifecycle, history, claims, constraints, access, concurrency', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 4);
  const cases = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const questions = new NeonQuestionRepository(pool);
  const caseSrv = createServer(createCaseHandler({ apiToken: () => ADMIN, repo: () => cases }));
  const qSrv = createServer(createQuestionsHandler({ apiToken: () => ADMIN, cases: () => cases, questions: () => questions }));
  await Promise.all([caseSrv, qSrv].map((s) => new Promise<void>((r) => s.listen(0, '127.0.0.1', r))));
  const port = (s: typeof caseSrv) => (s.address() as AddressInfo).port;
  const call = (srv: typeof caseSrv) => async (token: string | null, method: string, qs: string, body?: unknown) => {
    const r = await fetch(`http://127.0.0.1:${port(srv)}/${qs}`, {
      method, headers: { ...(token ? { 'x-case-token': token } : {}), 'content-type': 'application/json' }, body: body === undefined ? undefined : JSON.stringify(body),
    });
    return { status: r.status, json: (await r.json().catch(() => null)) as any };
  };
  const cc = call(caseSrv), qc = call(qSrv);
  const created: Array<{ caseId: string; propertyId: string }> = [];
  try {
    // two separate cases with checklists
    const mkCase = async (area: number) => {
      const c = (await cc(ADMIN, 'POST', '', { profile: { ...profile, area_m2: area } })).json;
      created.push({ caseId: c.case.id, propertyId: c.case.propertyId });
      const sid = (await cc(c.accessToken, 'POST', `?id=${c.case.id}&action=session`, {})).json.id;
      const items = (await cc(c.accessToken, 'POST', `?action=seed&session_id=${sid}`)).json as any[];
      return { id: c.case.id as string, token: c.accessToken as string, items };
    };
    const A = await mkCase(160), B = await mkCase(90);
    const roof = A.items.find((i) => i.code === 'roof-cover');

    // --- create (linked to an item, and free) and re-read ---
    const q1 = await qc(A.token, 'POST', `?case_id=${A.id}`, { text: 'Когда и кем меняли кровлю?', item_id: roof.id, priority: 'high', lang: 'ru' });
    assert.equal(q1.status, 201); assert.equal(q1.json.status, 'open'); assert.equal(q1.json.version, 1); assert.equal(q1.json.itemId, roof.id);
    const q2 = await qc(A.token, 'POST', `?case_id=${A.id}`, { text: 'Есть ли разрешение на строительство?' });
    assert.equal(q2.status, 201); assert.equal(q2.json.itemId, null);

    // --- item of another case is refused by the API ---
    const bItem = B.items[0];
    assert.equal((await qc(A.token, 'POST', `?case_id=${A.id}`, { text: 'x', item_id: bItem.id })).status, 400);
    assert.equal((await qc(A.token, 'POST', `?case_id=${A.id}`, { text: 'x', item_id: '00000000-0000-4000-8000-000000000000' })).status, 400);

    // --- answers: seller claims, history kept, status follows ---
    const a1 = await qc(A.token, 'POST', `?id=${q1.json.id}&action=answer`, { text: '2015, делал мастер, без бумаг', lang: 'ru', expected_version: 1 });
    assert.equal(a1.status, 201); assert.equal(a1.json.status, 'answered'); assert.equal(a1.json.version, 2);
    assert.equal(a1.json.answers[0].verification, 'seller_claim');
    const a2 = await qc(A.token, 'POST', `?id=${q1.json.id}&action=answer`, { text: 'Уточнил: чинили частично', source: 'voice' });
    assert.deepEqual(a2.json.answers.map((a: any) => a.text), ['2015, делал мастер, без бумаг', 'Уточнил: чинили частично'], 'order and history');
    assert.equal(a2.json.answers[1].source, 'voice');

    // --- no answer, then update ---
    const n = await qc(A.token, 'POST', `?id=${q2.json.id}&action=no_answer`, { expected_version: 1 });
    assert.equal(n.status, 200); assert.equal(n.json.status, 'no_answer'); assert.deepEqual(n.json.answers, []);
    const up = await qc(A.token, 'PATCH', `?id=${q2.json.id}`, { text: 'Есть ли разрешение и акт ввода в эксплуатацию?', priority: 'low', expected_version: 2 });
    assert.equal(up.status, 200); assert.equal(up.json.version, 3); assert.equal(up.json.priority, 'low'); assert.equal(up.json.status, 'no_answer');
    assert.equal((await qc(A.token, 'PATCH', `?id=${q2.json.id}`, { text: 'stale', expected_version: 1 })).status, 409);
    const unlink = await qc(A.token, 'PATCH', `?id=${q1.json.id}`, { item_id: null });
    assert.equal(unlink.json.itemId, null);
    assert.equal((await qc(A.token, 'PATCH', `?id=${q1.json.id}`, { item_id: roof.id })).json.itemId, roof.id);

    // --- re-read through a brand new pool: everything persisted ---
    const pool2 = createNeonPool(process.env.K002_DATABASE_URL, 2);
    try {
      const fresh = await new NeonQuestionRepository(pool2).list(A.id);
      assert.equal(fresh.length, 2);
      const f1 = fresh.find((q) => q.id === q1.json.id)!;
      assert.equal(f1.answers.length, 2); assert.equal(f1.status, 'answered'); assert.equal(f1.itemId, roof.id);
      assert.equal(fresh.find((q) => q.id === q2.json.id)!.status, 'no_answer');
    } finally { await pool2.end(); }

    // --- database-level constraints (bypassing the application) ---
    const bad = async (sql: string, params: unknown[], code = '23514') => {
      await assert.rejects(pool.query(sql, params), (e: any) => e.code === code, sql.slice(0, 60));
    };
    await bad("insert into public.seller_answers(case_id, question_id, answer_text, verification) values ($1,$2,'x','verified_fact')", [A.id, q1.json.id]);
    await bad("insert into public.seller_answers(case_id, question_id, answer_text, source) values ($1,$2,'x','rumour')", [A.id, q1.json.id]);
    await bad("insert into public.seller_answers(case_id, question_id, answer_text, lang) values ($1,$2,'x','de')", [A.id, q1.json.id]);
    await bad("insert into public.seller_questions(case_id, question_text, status) values ($1,'x','confirmed')", [A.id]);
    await bad("insert into public.seller_questions(case_id, question_text, priority) values ($1,'x','urgent')", [A.id]);
    await bad("update public.seller_answers set verification = 'verified' where question_id = $1", [q1.json.id]);
    await bad("insert into public.seller_answers(case_id, question_id, answer_text) values ($1,$2,'x')", [A.id, '00000000-0000-4000-8000-000000000000'], '23503');
    const defaults = await pool.query("select verification from public.seller_answers where question_id = $1", [q1.json.id]);
    assert.ok(defaults.rows.every((r) => r.verification === 'seller_claim'));

    // --- concurrency: two writers with the same version, exactly one wins ---
    const q3 = (await qc(A.token, 'POST', `?case_id=${A.id}`, { text: 'Гонка версий' })).json;
    const race = await Promise.all([
      qc(A.token, 'POST', `?id=${q3.id}&action=answer`, { text: 'ответ 1', expected_version: 1 }),
      qc(A.token, 'POST', `?id=${q3.id}&action=answer`, { text: 'ответ 2', expected_version: 1 }),
    ]);
    assert.deepEqual(race.map((r) => r.status).sort(), [201, 409]);
    assert.equal((await questions.list(A.id)).find((q) => q.id === q3.id)!.answers.length, 1);

    // --- access control ---
    assert.equal((await qc(null, 'GET', `?case_id=${A.id}`)).status, 401);
    assert.equal((await qc('wrong', 'GET', `?case_id=${A.id}`)).status, 404);
    assert.equal((await qc(B.token, 'GET', `?case_id=${A.id}`)).status, 404, 'case B cannot list case A');
    assert.equal((await qc(B.token, 'POST', `?case_id=${A.id}`, { text: 'inject' })).status, 404);
    for (const [m, qs, body] of [['PATCH', `?id=${q1.json.id}`, { text: 'hacked' }], ['DELETE', `?id=${q1.json.id}`, undefined],
      ['POST', `?id=${q1.json.id}&action=answer`, { text: 'forged' }], ['POST', `?id=${q1.json.id}&action=no_answer`, {}]] as const) {
      assert.equal((await qc(B.token, m, qs, body)).status, 404, `${m} by case B`);
    }
    const intact = (await questions.list(A.id)).find((q) => q.id === q1.json.id)!;
    assert.equal(intact.text, 'Когда и кем меняли кровлю?'); assert.equal(intact.answers.length, 2);
    assert.equal((await qc(ADMIN, 'GET', `?case_id=${A.id}`)).status, 200);
    assert.equal((await qc(A.token, 'GET', `?case_id=${B.id}`)).status, 404);

    // --- soft delete keeps rows and history ---
    assert.equal((await qc(A.token, 'DELETE', `?id=${q1.json.id}`)).status, 200);
    assert.equal((await qc(A.token, 'DELETE', `?id=${q1.json.id}`)).status, 404);
    assert.equal((await questions.list(A.id)).some((q) => q.id === q1.json.id), false);
    const kept = await pool.query('select (select count(*) from public.seller_answers where question_id = $1) as answers, (select deleted_at is not null from public.seller_questions where id = $1) as soft', [q1.json.id]);
    assert.equal(Number(kept.rows[0].answers), 2); assert.equal(kept.rows[0].soft, true);
    assert.equal((await qc(A.token, 'POST', `?id=${q1.json.id}&action=answer`, { text: 'late' })).status, 404);

    // --- history events in order ---
    const ev = (await pool.query("select event_type from public.case_events where case_id = $1 and event_type like 'question.%' or case_id = $1 and event_type like 'answer.%' order by created_at, id", [A.id])).rows.map((r) => r.event_type);
    assert.ok(ev.includes('question.created') && ev.includes('answer.added') && ev.includes('question.no_answer') && ev.includes('question.updated') && ev.includes('question.deleted'), ev.join(','));
    assert.ok(ev.indexOf('question.created') < ev.indexOf('answer.added') && ev.indexOf('answer.added') < ev.lastIndexOf('question.deleted'));

    // --- the case aggregate (K-004) and checklist are untouched ---
    const agg = (await cc(A.token, 'GET', `?id=${A.id}`)).json;
    assert.equal(agg.checklist.length, A.items.length);
    assert.ok(!('questions' in agg), 'K-004 aggregate contract unchanged');
  } finally {
    qSrv.close(); caseSrv.close();
    for (const c of created) { // only cases created by this run
      await pool.query('delete from public.inspection_cases where id = $1', [c.caseId]);
      await pool.query('delete from public.properties where id = $1', [c.propertyId]);
    }
    await pool.end();
  }
});
