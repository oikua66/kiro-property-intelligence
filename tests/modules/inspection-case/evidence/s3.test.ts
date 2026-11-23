import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import {
  PROJECT_PREFIX, S3ConfigError, S3EvidenceStorage, s3ConfigFromEnv, validateS3Config, type S3EvidenceConfig, type S3Like,
} from '../../../../modules/inspection-case/evidence/s3';
import { selectEvidenceStorage } from '../../../../modules/inspection-case/evidence/select';
import { EvidenceService } from '../../../../modules/inspection-case/evidence/service';
import { sha256Hex } from '../../../../modules/inspection-case/evidence/image';
import { VercelBlobEvidenceStorage } from '../../../../modules/inspection-case/evidence/vercel-blob';
import { NotFoundError, StorageUnavailableError } from '../../../../modules/inspection-case/types';
import { FakeEvidenceRepo, jpeg } from './helpers';

// Offline only: a fake S3 client. No network, no real bucket, no real credentials.
const CASE = '11111111-1111-4111-8111-111111111111';
const ITEM = '33333333-3333-4333-8333-333333333333';
const EV = '77777777-7777-4777-8777-777777777777';
const KEY = `cases/${CASE}/${EV}.jpg`;

const config = (over: Partial<S3EvidenceConfig> = {}): S3EvidenceConfig => ({
  endpoint: 'https://s3.eu-west-par.io.cloud.ovh.net/', region: 'eu-west-par', bucket: 'just2digi-infrastructure',
  projectPrefix: PROJECT_PREFIX, environment: 'development', accessKeyId: 'test-id-not-real', secretAccessKey: 'test-secret-not-real',
  timeoutMs: 200, ...over,
});

type Op = 'put' | 'get' | 'head' | 'delete';
const s3Error = (errName: string, httpStatusCode?: number, message = 'provider said something with secret-ish details') =>
  Object.assign(new Error(message), { name: errName, $metadata: httpStatusCode ? { httpStatusCode } : {} });

/** In-memory S3 that records every command and can fail per operation. */
class FakeS3 implements S3Like {
  objects = new Map<string, { body: Buffer; type: string }>();
  calls: Array<{ op: Op; input: any }> = [];
  fail: Partial<Record<Op, Error>> = {};
  hang: Partial<Record<Op, boolean>> = {};
  async send(command: unknown, options?: { abortSignal?: AbortSignal }): Promise<any> {
    const op: Op = command instanceof PutObjectCommand ? 'put' : command instanceof GetObjectCommand ? 'get'
      : command instanceof HeadObjectCommand ? 'head' : command instanceof DeleteObjectCommand ? 'delete' : (() => { throw new Error('unexpected command'); })();
    const input = (command as { input: any }).input;
    this.calls.push({ op, input });
    if (this.hang[op]) {
      await new Promise((_r, rej) => options?.abortSignal?.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' }))));
    }
    if (this.fail[op]) throw this.fail[op];
    const id = `${input.Bucket}/${input.Key}`;
    if (op === 'put') { this.objects.set(id, { body: Buffer.from(input.Body), type: input.ContentType }); return {}; }
    if (op === 'delete') { this.objects.delete(id); return {}; } // S3 delete is idempotent
    const o = this.objects.get(id);
    if (!o) throw op === 'head' ? s3Error('NotFound', 404) : s3Error('NoSuchKey', 404);
    if (op === 'head') return { ContentLength: o.body.length };
    return { ContentLength: o.body.length, ContentType: o.type, Body: { transformToByteArray: async () => new Uint8Array(o.body) } };
  }
}
const setup = (over: Partial<S3EvidenceConfig> = {}) => { const s3 = new FakeS3(); return { s3, store: new S3EvidenceStorage(s3, config(over)) }; };

test('config: valid OVH configuration is accepted', () => {
  const c = validateS3Config(config());
  assert.equal(c.endpoint, 'https://s3.eu-west-par.io.cloud.ovh.net');
  assert.equal(c.projectPrefix, 'kiro-property-intelligence/');
});

test('config: non-OVH, http, credentials in URL, wrong region, bad prefix/env/bucket and missing secrets are refused', () => {
  const bad: Array<[Partial<S3EvidenceConfig>, RegExp]> = [
    [{ endpoint: 'http://s3.eu-west-par.io.cloud.ovh.net/' }, /https/],
    [{ endpoint: 'https://s3.amazonaws.com/' }, /OVHcloud/],
    [{ endpoint: 'https://s3.eu-west-par.io.cloud.ovh.net.evil.com/' }, /OVHcloud/],
    [{ endpoint: 'https://user:pw@s3.eu-west-par.io.cloud.ovh.net/' }, /bare/],
    [{ endpoint: 'https://s3.eu-west-par.io.cloud.ovh.net/other-bucket/' }, /bare/],
    [{ endpoint: 'not a url' }, /valid URL/],
    [{ region: 'gra' }, /does not match/],
    [{ region: '' }, /S3_REGION/],
    [{ projectPrefix: 'other-project/' }, /S3_PREFIX/],
    [{ projectPrefix: '' }, /S3_PREFIX/],
    [{ projectPrefix: '../' }, /S3_PREFIX/],
    [{ projectPrefix: 'kiro-property-intelligence' }, /S3_PREFIX/],
    [{ environment: '' }, /S3_ENVIRONMENT/],
    [{ environment: '../production' }, /S3_ENVIRONMENT/],
    [{ environment: 'Dev/x' }, /S3_ENVIRONMENT/],
    [{ bucket: 'Bad_Bucket' }, /S3_BUCKET/],
    [{ bucket: 'a..b' }, /S3_BUCKET/],
    [{ accessKeyId: '' }, /credentials/],
    [{ secretAccessKey: '' }, /credentials/],
  ];
  for (const [over, why] of bad) {
    assert.throws(() => validateS3Config(config(over)), (e: unknown) => e instanceof S3ConfigError && why.test((e as Error).message), JSON.stringify(over));
  }
  try { validateS3Config(config({ endpoint: 'https://s3.amazonaws.com/' })); } catch (e) {
    assert.doesNotMatch((e as Error).message, /test-secret-not-real|test-id-not-real/, 'secrets are never echoed');
  }
});

test('config from environment variable names', () => {
  const env = {
    S3_ENDPOINT: 'https://s3.eu-west-par.io.cloud.ovh.net/', S3_REGION: 'eu-west-par', S3_BUCKET: 'just2digi-infrastructure',
    S3_PREFIX: 'kiro-property-intelligence/', S3_ENVIRONMENT: 'development', S3_ACCESS_KEY_ID: 'id', S3_SECRET_ACCESS_KEY: 'secret',
  } as NodeJS.ProcessEnv;
  const c = s3ConfigFromEnv(env);
  assert.equal(c.environment, 'development'); assert.equal(c.forcePathStyle, false);
  assert.equal(s3ConfigFromEnv({ ...env, S3_FORCE_PATH_STYLE: 'true' }).forcePathStyle, true);
  assert.throws(() => s3ConfigFromEnv({ ...env, S3_PREFIX: undefined }), S3ConfigError);
});

test('keys are confined to bucket/project/environment; traversal and foreign keys are refused before any request', async () => {
  const { s3, store } = setup();
  assert.equal(store.objectKey(KEY), `kiro-property-intelligence/development/${KEY}`);
  assert.equal(store.backend, 'ovh-s3:just2digi-infrastructure/kiro-property-intelligence/development/');
  for (const bad of ['../x.jpg', `cases/${CASE}/../../other/${EV}.jpg`, `/cases/${CASE}/${EV}.jpg`, `other-project/${KEY}`,
    `cases/${CASE}/${EV}.svg`, `cases/${CASE}/${EV}.jpg/../../x`, `cases/${CASE}//${EV}.jpg`, '']) {
    await assert.rejects(store.put(bad, jpeg(), 'image/jpeg'), /invalid storage key/, bad);
    await assert.rejects(store.get(bad), /invalid storage key/);
    await assert.rejects(store.delete(bad), /invalid storage key/);
    await assert.rejects(store.exists(bad), /invalid storage key/);
  }
  assert.equal(s3.calls.length, 0, 'no request was sent for a refused key');
});

test('put/get/exists/delete round trip; private by default; content type and length sent', async () => {
  const { s3, store } = setup();
  const bytes = jpeg(3000);
  await store.put(KEY, bytes, 'image/jpeg');
  const put = s3.calls[0];
  assert.equal(put.op, 'put');
  assert.equal(put.input.Bucket, 'just2digi-infrastructure');
  assert.equal(put.input.Key, `kiro-property-intelligence/development/${KEY}`);
  assert.equal(put.input.ContentType, 'image/jpeg'); assert.equal(put.input.ContentLength, bytes.length);
  assert.equal(put.input.ACL, undefined, 'no ACL is sent, so nothing is made public');
  assert.ok(!('GrantRead' in put.input) && !('GrantFullControl' in put.input));
  assert.equal(await store.exists(KEY), true);
  const got = await store.get(KEY);
  assert.deepEqual(got!.bytes, bytes); assert.equal(got!.contentType, 'image/jpeg');
  await store.delete(KEY);
  assert.equal(await store.exists(KEY), false);
  assert.equal(await store.get(KEY), null);
  await store.delete(KEY); // idempotent
});

test('environments are isolated: development cannot read preview objects', async () => {
  const s3 = new FakeS3();
  const dev = new S3EvidenceStorage(s3, config({ environment: 'development' }));
  const prev = new S3EvidenceStorage(s3, config({ environment: 'preview' }));
  await prev.put(KEY, jpeg(), 'image/jpeg');
  assert.equal(await dev.exists(KEY), false);
  assert.equal(await dev.get(KEY), null);
  assert.notEqual(dev.backend, prev.backend);
});

test('HEAD/exists: missing object is false; denied, missing bucket and provider errors throw', async () => {
  const cases: Array<[Error, 'false' | 'throw']> = [
    [s3Error('NotFound', 404), 'false'],
    [s3Error('UnknownError', 404), 'false'],
    [s3Error('Forbidden', 403), 'throw'],
    [s3Error('NotFound', 403), 'throw'],      // a denied HEAD has no body; status wins over the name
    [s3Error('AccessDenied', 403), 'throw'],
    [s3Error('NoSuchBucket', 404), 'throw'],  // a missing bucket is a configuration problem, not a missing photo
    [s3Error('InternalError', 500), 'throw'],
    [s3Error('SlowDown', 503), 'throw'],
    [s3Error('TimeoutError'), 'throw'],
    [new Error('socket hang up'), 'throw'],
  ];
  for (const [err, want] of cases) {
    const { s3, store } = setup();
    s3.fail.head = err;
    if (want === 'false') assert.equal(await store.exists(KEY), false, err.name);
    else await assert.rejects(store.exists(KEY), StorageUnavailableError, `${err.name}`);
  }
});

test('GET: missing object is null; denied and provider errors throw; oversized and empty bodies are refused', async () => {
  for (const [err, want] of [[s3Error('NoSuchKey', 404), 'null'], [s3Error('AccessDenied', 403), 'throw'], [s3Error('NoSuchBucket', 404), 'throw'], [s3Error('InternalError', 500), 'throw']] as const) {
    const { s3, store } = setup();
    s3.fail.get = err;
    if (want === 'null') assert.equal(await store.get(KEY), null);
    else await assert.rejects(store.get(KEY), StorageUnavailableError, err.name);
  }
  const big = { send: async () => ({ ContentLength: 10 * 1024 * 1024 + 1, Body: { transformToByteArray: async () => new Uint8Array(1) } }) };
  await assert.rejects(new S3EvidenceStorage(big, config()).get(KEY), /exceeds/);
  const lying = { send: async () => ({ Body: { transformToByteArray: async () => new Uint8Array(10 * 1024 * 1024 + 1) } }) };
  await assert.rejects(new S3EvidenceStorage(lying, config()).get(KEY), /exceeds/);
  const noBody = { send: async () => ({ ContentLength: 5 }) };
  await assert.rejects(new S3EvidenceStorage(noBody, config()).get(KEY), /no body/);
});

test('DELETE: missing object is fine; denied and provider errors throw', async () => {
  for (const [err, ok] of [[s3Error('NoSuchKey', 404), true], [s3Error('AccessDenied', 403), false], [s3Error('NoSuchBucket', 404), false], [s3Error('InternalError', 500), false]] as const) {
    const { s3, store } = setup();
    s3.fail.delete = err;
    if (ok) await store.delete(KEY); else await assert.rejects(store.delete(KEY), StorageUnavailableError, err.name);
  }
});

test('PUT: provider errors become StorageUnavailableError without leaking messages or credentials', async () => {
  const { s3, store } = setup();
  s3.fail.put = s3Error('AccessDenied', 403, 'denied for key test-id-not-real with signature xyz');
  await assert.rejects(store.put(KEY, jpeg(), 'image/jpeg'), (e: unknown) => {
    assert.ok(e instanceof StorageUnavailableError);
    assert.equal((e as Error).message, 's3 put failed: AccessDenied (403)');
    return true;
  });
  await assert.rejects(store.put(KEY, Buffer.alloc(10 * 1024 * 1024 + 1), 'image/jpeg'), /larger than/);
});

test('timeout aborts a hanging request', async () => {
  const { s3, store } = setup({ timeoutMs: 30 });
  s3.hang.head = true;
  await assert.rejects(store.exists(KEY), (e: unknown) => e instanceof StorageUnavailableError && /AbortError/.test((e as Error).message));
});

// --- integration with the unchanged EvidenceService flow (pending -> stored, checksums, compensation) ---
const svcSetup = () => {
  const s3 = new FakeS3();
  const storage = new S3EvidenceStorage(s3, config());
  const repo = new FakeEvidenceRepo({ [ITEM]: CASE });
  return { s3, storage, repo, svc: new EvidenceService(repo, storage, { log: () => undefined }) };
};

test('EvidenceService over S3: upload stores under the scoped key, read verifies SHA-256, delete removes the object', async () => {
  const { s3, repo, svc } = svcSetup();
  const bytes = jpeg(4000);
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes });
  const row = repo.rows.get(v.id)!;
  assert.equal(row.storageBackend, 'ovh-s3:just2digi-infrastructure/kiro-property-intelligence/development/');
  assert.match(row.storageKey, /^cases\//, 'the database keeps the logical key; the scope is not duplicated in metadata');
  assert.ok(s3.objects.has(`just2digi-infrastructure/kiro-property-intelligence/development/${row.storageKey}`));
  assert.deepEqual((await svc.read(v.id)).bytes, bytes);
  const obj = s3.objects.get(`just2digi-infrastructure/kiro-property-intelligence/development/${row.storageKey}`)!;
  obj.body[20] ^= 0xff;
  await assert.rejects(svc.read(v.id), /integrity/);
  obj.body[20] ^= 0xff;
  await svc.remove(v.id);
  assert.equal(s3.objects.size, 0); assert.equal(repo.rows.get(v.id)!.storageRemoved, true);
});

test('EvidenceService over S3: put failure leaves nothing; DB failure after put removes the object', async () => {
  const a = svcSetup();
  a.s3.fail.put = s3Error('ServiceUnavailable', 503);
  await assert.rejects(a.svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }), StorageUnavailableError);
  assert.equal(a.repo.rows.size, 0); assert.equal(a.s3.objects.size, 0);
  const b = svcSetup();
  b.repo.fail.markStored = true;
  await assert.rejects(b.svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }));
  assert.equal(b.s3.objects.size, 0); assert.equal(b.repo.rows.size, 0);
});

test('EvidenceService over S3: denied read is an outage (503), not a missing photo; missing object is 404', async () => {
  const { s3, repo, svc } = svcSetup();
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() });
  s3.fail.get = s3Error('AccessDenied', 403);
  await assert.rejects(svc.read(v.id), StorageUnavailableError);
  delete s3.fail.get;
  s3.objects.clear();
  await assert.rejects(svc.read(v.id), NotFoundError);
  assert.equal(repo.rows.get(v.id)!.status, 'stored', 'nothing is deleted automatically');
});

test('EvidenceService over S3: failed delete is retried by sweep; no object is removed in another scope', async () => {
  const { s3, repo, svc } = svcSetup();
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() });
  s3.fail.delete = s3Error('InternalError', 500);
  await svc.remove(v.id);
  assert.equal(repo.rows.get(v.id)!.storageRemoved, false);
  delete s3.fail.delete;
  assert.equal((await svc.sweep()).purged, 1);
  assert.equal(s3.objects.size, 0);
});

test('legacy rows: rows of another backend are never read, deleted or swept through S3', async () => {
  const { s3, repo, svc, storage } = svcSetup();
  const legacy = { id: EV, caseId: CASE, itemId: ITEM, storageKey: KEY, mimeType: 'image/jpeg', sizeBytes: 10, sha256: sha256Hex(Buffer.from('x')),
    capturedAt: '2026-11-11T00:00:00.000Z', status: 'stored' as const, storageBackend: 'vercel-blob-private', storageRemoved: false };
  repo.rows.set(EV, { ...legacy });
  await assert.rejects(svc.read(EV), (e: unknown) => e instanceof StorageUnavailableError && /another storage backend/.test((e as Error).message));
  await svc.remove(EV);
  assert.equal(repo.rows.get(EV)!.status, 'deleted', 'metadata delete still works');
  assert.equal(repo.rows.get(EV)!.storageRemoved, false, 'legacy object is left for its own backend');
  repo.rows.set('pending-legacy', { ...legacy, id: 'pending-legacy', status: 'pending' });
  const out = await svc.sweep(0);
  assert.equal(out.skipped, 2); assert.equal(out.purged, 0); assert.equal(out.discarded, 0);
  assert.equal(repo.rows.get(EV)!.storageBackend, 'vercel-blob-private', 'backend identity is never rewritten');
  assert.equal(s3.calls.filter((c) => c.op !== 'put').length, 0, 'no S3 request for legacy rows');
  // a row written by another S3 scope (e.g. preview) is also refused
  repo.rows.set('other-scope', { ...legacy, id: 'other-scope', storageBackend: storage.backend.replace('development', 'preview') });
  await assert.rejects(svc.read('other-scope'), StorageUnavailableError);
});

test('storage selection: ovh-s3 never falls back to Vercel Blob; legacy unset mode keeps old behaviour', () => {
  const s3env = {
    EVIDENCE_STORAGE: 'ovh-s3', S3_ENDPOINT: 'https://s3.eu-west-par.io.cloud.ovh.net/', S3_REGION: 'eu-west-par', S3_BUCKET: 'just2digi-infrastructure',
    S3_PREFIX: 'kiro-property-intelligence/', S3_ENVIRONMENT: 'development', S3_ACCESS_KEY_ID: 'id', S3_SECRET_ACCESS_KEY: 'secret',
    BLOB_READ_WRITE_TOKEN: 'legacy-token-present',
  } as NodeJS.ProcessEnv;
  const fakeMake = (c: S3EvidenceConfig) => new S3EvidenceStorage(new FakeS3(), c);
  const ok = selectEvidenceStorage(s3env, { s3: fakeMake });
  assert.ok(ok.storage instanceof S3EvidenceStorage, 'OVH chosen even though Blob variables exist');
  const broken = selectEvidenceStorage({ ...s3env, S3_SECRET_ACCESS_KEY: '' }, { s3: fakeMake });
  assert.equal(broken.storage, null, 'invalid S3 config disables storage instead of falling back');
  assert.match(broken.reason!, /credentials/); assert.doesNotMatch(broken.reason!, /secret|legacy-token/);
  assert.ok(selectEvidenceStorage({ BLOB_READ_WRITE_TOKEN: 'x' } as NodeJS.ProcessEnv).storage instanceof VercelBlobEvidenceStorage, 'legacy deployments unchanged');
  assert.ok(selectEvidenceStorage({ EVIDENCE_STORAGE: 'vercel-blob', BLOB_STORE_ID: 'x' } as NodeJS.ProcessEnv).storage instanceof VercelBlobEvidenceStorage);
  assert.equal(selectEvidenceStorage({ EVIDENCE_STORAGE: 'vercel-blob' } as NodeJS.ProcessEnv).storage, null);
  assert.equal(selectEvidenceStorage({} as NodeJS.ProcessEnv).storage, null);
  assert.equal(selectEvidenceStorage({ EVIDENCE_STORAGE: 'ftp' } as NodeJS.ProcessEnv).storage, null);
});

test('the real client is built with explicit credentials and conservative checksum settings', async () => {
  const store = S3EvidenceStorage.fromConfig(config());
  const client = (store as unknown as { client: { config: any } }).client;
  const creds = await client.config.credentials();
  assert.equal(creds.accessKeyId, 'test-id-not-real', 'no ambient credential chain');
  assert.equal(await client.config.region(), 'eu-west-par');
  assert.equal(client.config.forcePathStyle, false);
  assert.equal(client.config.requestChecksumCalculation === 'WHEN_REQUIRED' || (await client.config.requestChecksumCalculation?.()) === 'WHEN_REQUIRED', true);
});
