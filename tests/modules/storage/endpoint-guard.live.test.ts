import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Pool } from 'pg';
import { assertTestBranch } from '../../../scripts/neon-guard';
import { withVerifiedTls } from '../../../modules/storage/neon';
import { EndpointBlockedError, defaultPolicy, endpointIdOf, guardPool } from '../../../modules/storage/endpoint-guard';

const url = process.env.K002_DATABASE_URL;
const live = url && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';

test('live: server-reported endpoint matches policy; a stricter policy blocks the real connection', { skip: !live }, async () => {
  const ep = endpointIdOf(assertTestBranch(url))!;
  const pool = new Pool({ connectionString: withVerifiedTls(url!), max: 1 });
  try {
    await guardPool(pool, ep).query('select 1'); // passes: real endpoint and project are approved
    const strict = { ...defaultPolicy(), project: 'some-other-project' };
    await assert.rejects(guardPool(pool, ep, strict).query('select 1'), EndpointBlockedError);
    const wrongBranch = { ...defaultPolicy(), branch: 'br-other-branch-1' };
    await assert.rejects(guardPool(pool, ep, wrongBranch).query('select 1'), EndpointBlockedError);
    const denied = { ...defaultPolicy(), denied: [ep] };
    await assert.rejects(guardPool(pool, ep, denied).query('select 1'), EndpointBlockedError);
  } finally { await pool.end(); }
});
