import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectImage, sha256Hex, MAX_IMAGE_BYTES } from '../../../../modules/inspection-case/evidence/image';
import { EvidenceService } from '../../../../modules/inspection-case/evidence/service';
import { assertSafeKey } from '../../../../modules/inspection-case/evidence/storage';
import { ConflictError, NotFoundError, PayloadTooLargeError, StorageUnavailableError, UnsupportedMediaError, ValidationError } from '../../../../modules/inspection-case/types';
import { FakeEvidenceRepo, FlakyStorage, heic, jpeg, png, webp } from './helpers';

const CASE = '11111111-1111-4111-8111-111111111111';
const ITEM = '33333333-3333-4333-8333-333333333333';
const quiet = { log: () => undefined };
const setup = (opts: ConstructorParameters<typeof EvidenceService>[2] = quiet) => {
  const repo = new FakeEvidenceRepo({ [ITEM]: CASE });
  const storage = new FlakyStorage();
  return { repo, storage, svc: new EvidenceService(repo, storage, opts) };
};

test('real file type comes from content, not from the declared name or type', () => {
  assert.equal(detectImage(jpeg()).mime, 'image/jpeg');
  assert.equal(detectImage(png()).mime, 'image/png');
  assert.equal(detectImage(webp()).mime, 'image/webp');
  assert.throws(() => detectImage(heic()), (e: unknown) => e instanceof UnsupportedMediaError && /HEIC/.test((e as Error).message));
  assert.throws(() => detectImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')), UnsupportedMediaError);
  assert.throws(() => detectImage(Buffer.from('%PDF-1.7 fake pdf renamed to .jpg')), UnsupportedMediaError);
  assert.throws(() => detectImage(Buffer.from('MZ\x90\x00 executable renamed')), UnsupportedMediaError);
  assert.throws(() => detectImage(Buffer.from([1, 2, 3])), ValidationError);
});

test('upload stores bytes privately, records hash/size/mime and can be read back intact', async () => {
  const { svc, storage, repo } = setup();
  const bytes = jpeg(5000);
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes, capturedAt: '2026-11-11T10:00:00Z' });
  assert.equal(v.status, 'stored'); assert.equal(v.mimeType, 'image/jpeg'); assert.equal(v.sizeBytes, bytes.length);
  assert.equal(v.sha256, sha256Hex(bytes)); assert.equal(v.capturedAt, '2026-11-11T10:00:00.000Z');
  const key = repo.rows.get(v.id)!.storageKey;
  assert.match(key, new RegExp(`^cases/${CASE}/${v.id}\\.jpg$`));
  assert.equal(storage.inner.objects.size, 1);
  const r = await svc.read(v.id);
  assert.deepEqual(r.bytes, bytes); assert.equal(r.contentType, 'image/jpeg');
});

test('several photos on one item; the same image twice is refused; limit of 10 per item', async () => {
  const { svc } = setup();
  const same = png();
  await svc.upload({ caseId: CASE, itemId: ITEM, bytes: same });
  await svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() });
  await svc.upload({ caseId: CASE, itemId: ITEM, bytes: webp() });
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: same }), ConflictError);
  for (let i = 0; i < 7; i++) await svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() });
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }), /at most 10/);
});

test('size limits: empty, over the upload limit, and never above 10 MB', async () => {
  const { svc } = setup({ ...quiet, maxUploadBytes: 3000 });
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: Buffer.alloc(0) }), ValidationError);
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg(3000) }), PayloadTooLargeError);
  const big = setup({ ...quiet, maxUploadBytes: 50 * 1024 * 1024 }); // cannot exceed the 10 MB MVP ceiling
  await assert.rejects(big.svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg(MAX_IMAGE_BYTES + 1) }), PayloadTooLargeError);
});

test('item of another case is refused and nothing is stored', async () => {
  const { svc, storage } = setup();
  await assert.rejects(svc.upload({ caseId: '99999999-9999-4999-8999-999999999999', itemId: ITEM, bytes: jpeg() }), NotFoundError);
  assert.equal(storage.inner.objects.size, 0);
});

test('partial failure: storage down on upload leaves no row and no bytes', async () => {
  const { svc, storage, repo } = setup();
  storage.failPut = true;
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }), StorageUnavailableError);
  assert.equal(repo.rows.size, 0); assert.equal(storage.inner.objects.size, 0);
});

test('partial failure: database fails after bytes were stored -> bytes removed, no visible photo', async () => {
  const { svc, storage, repo } = setup();
  repo.fail.markStored = true;
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }), /db down/);
  assert.equal(storage.inner.objects.size, 0); assert.equal(repo.rows.size, 0);
});

test('partial failure: database AND cleanup fail -> pending row stays hidden; sweep repairs it', async () => {
  const { svc, storage, repo } = setup();
  repo.fail.markStored = true; storage.failDelete = true;
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }));
  const [row] = [...repo.rows.values()];
  assert.equal(row.status, 'pending');
  await assert.rejects(svc.read(row.id), NotFoundError, 'pending photos are never served');
  repo.fail.markStored = false; storage.failDelete = false;
  const out = await svc.sweep(0);
  assert.equal(out.published, 1);
  assert.equal((await svc.read(row.id)).view.status, 'stored');
});

test('sweep discards a pending row whose object never arrived', async () => {
  const { svc, repo, storage } = setup();
  storage.failPut = true;
  repo.fail.discardPending = true;
  await assert.rejects(svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() }));
  assert.equal(repo.rows.size, 1);
  repo.fail.discardPending = false;
  assert.equal((await svc.sweep(0)).discarded, 1);
  assert.equal(repo.rows.size, 0);
});

test('delete: photo is unreachable at once; storage failure is retried by sweep', async () => {
  const { svc, storage, repo } = setup();
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() });
  storage.failDelete = true;
  await svc.remove(v.id); // does not throw: DB-first
  await assert.rejects(svc.read(v.id), NotFoundError);
  assert.equal(storage.inner.objects.size, 1, 'object still there, flagged for purge');
  assert.equal(repo.rows.get(v.id)!.storageRemoved, false);
  storage.failDelete = false;
  assert.equal((await svc.sweep()).purged, 1);
  assert.equal(storage.inner.objects.size, 0); assert.equal(repo.rows.get(v.id)!.storageRemoved, true);
  await svc.remove(v.id); // idempotent
  await assert.rejects(svc.remove('00000000-0000-4000-8000-000000000000'), NotFoundError);
});

test('after delete the same image can be uploaded again', async () => {
  const { svc } = setup();
  const b = jpeg();
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes: b });
  await svc.remove(v.id);
  await svc.upload({ caseId: CASE, itemId: ITEM, bytes: b });
});

test('integrity: tampered or missing object is not served', async () => {
  const { svc, storage, repo } = setup();
  const v = await svc.upload({ caseId: CASE, itemId: ITEM, bytes: jpeg() });
  const key = repo.rows.get(v.id)!.storageKey;
  storage.inner.objects.get(key)!.bytes[10] ^= 0xff;
  await assert.rejects(svc.read(v.id), StorageUnavailableError);
  storage.inner.objects.delete(key);
  await assert.rejects(svc.read(v.id), NotFoundError);
});

test('storage keys are validated (no path traversal)', () => {
  assertSafeKey(`cases/${CASE}/${ITEM}.jpg`);
  for (const bad of ['../etc/passwd', `cases/${CASE}/../../x.jpg`, `cases/${CASE}/${ITEM}.svg`, '/abs/path.jpg', `cases/x/${ITEM}.jpg`]) {
    assert.throws(() => assertSafeKey(bad));
  }
});
