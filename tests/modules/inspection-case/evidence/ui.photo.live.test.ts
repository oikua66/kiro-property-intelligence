import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { JSDOM } from 'jsdom';
import { assertTestBranch } from '../../../../scripts/neon-guard';
import { createNeonPool, NeonPropertyMemoryRepository } from '../../../../modules/storage/neon';
import { NeonCaseRepository, createCaseHandler } from '../../../../modules/inspection-case';
import { EvidenceService, NeonEvidenceRepository, createEvidenceHandler } from '../../../../modules/inspection-case/evidence';
import { renderInspectionPage } from '../../../../modules/inspection-case/ui';
import { FlakyStorage, jpeg } from './helpers';

// Real page script (jsdom) -> real APIs -> Neon development branch + isolated in-memory object store.
// jsdom has no canvas/camera: the page's compress step is replaced through the documented window.yleCompress hook.
const live = process.env.K002_DATABASE_URL && process.env.K002_CONFIRM_TEST_BRANCH === 'yes';
const ADMIN = 'ui-photo-test-server-token';
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('page: take/choose photo, preview, send, thumbnails survive reload, full view, delete, error messages', { skip: !live }, async () => {
  const pool = createNeonPool(assertTestBranch(process.env.K002_DATABASE_URL), 4);
  const cases = new NeonCaseRepository(pool, new NeonPropertyMemoryRepository(pool));
  const storage = new FlakyStorage();
  const svc = new EvidenceService(new NeonEvidenceRepository(pool), storage, { log: () => undefined });
  const caseApi = createCaseHandler({ apiToken: () => ADMIN, repo: () => cases, demo: () => ({ enabled: true, limits: { perClient: 1000, global: 1000, windowMs: 3600000 } }) });
  const evApi = createEvidenceHandler({ apiToken: () => ADMIN, repo: () => cases, service: () => svc });
  const server = createServer((req, res) => {
    if (req.url?.startsWith('/api/case')) return void caseApi(req, res);
    if (req.url?.startsWith('/api/evidence')) return void evApi(req, res);
    res.setHeader('content-type', 'text/html; charset=utf-8');
    res.end(renderInspectionPage());
  });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  let caseId: string | undefined;
  let urlCounter = 0;
  let compressMode: 'ok' | 'fail' = 'ok';

  const open = (storageValue: string | null) => JSDOM.fromURL(base, {
    runScripts: 'dangerously', pretendToBeVisual: true,
    beforeParse(w: any) { w.sessionStorage.setItem("yle.session", "1"); // K-020: a visit already started (landing tested in landing.test.ts)

      w.fetch = (u: string, o: RequestInit) => fetch(new URL(u, base), o);
      w.alert = () => undefined; w.confirm = () => true; w.scrollTo = () => undefined;
      w.URL.createObjectURL = () => `blob:test-${++urlCounter}`; w.URL.revokeObjectURL = () => undefined;
      w.yleCompress = async () => { if (compressMode === 'fail') throw new Error('decode'); return new Blob([new Uint8Array(jpeg(6000))], { type: 'image/jpeg' }); };
      w.localStorage.setItem('yle.v1', storageValue ?? JSON.stringify({ lang: 'ru' })); w.localStorage.setItem('yle.splash', '1'); // Russian page, no intro
    },
  });
  const until = async (fn: () => boolean, label: string, ms = 120000) => {
    const t = Date.now(); while (Date.now() - t < ms) { if (fn()) return; await sleep(150); } throw new Error('timeout: ' + label);
  };
  const choose = (w: any, d: Document, btnIndex: number) => {
    const inp = d.querySelectorAll('.photos input[type=file]')[btnIndex] as HTMLInputElement;
    Object.defineProperty(inp, 'files', { value: [new w.File([new Uint8Array(jpeg(9000))], 'IMG_0001.jpg', { type: 'image/jpeg' })], configurable: true });
    inp.dispatchEvent(new w.Event('change'));
  };

  try {
    const dom = await open(null);
    const w = dom.window as any; const d = w.document as Document;
    // Rework 3 (KCF-001): no demo button; the house sample goes through the one research screen
    await until(() => !!d.querySelector('[data-m=sample-house]'), 'research screen'); (d.querySelector('[data-m=sample-house]') as HTMLElement).click(); (d.querySelector('[data-m=run]') as HTMLElement).click();
    { const t0 = Date.now(); while (Date.now() - t0 < 120000 && !d.querySelector('[data-nav=inspect]') && !d.querySelector('.el')) await sleep(200); const go = d.querySelector('[data-nav=inspect]') as HTMLElement | null; if (go) go.click(); } // overview first, then the inspection
    await until(() => d.querySelectorAll('[data-el]').length > 0, 'elements');
    caseId = JSON.parse(w.localStorage.getItem('yle.v1')).caseId;
    // open the walls element
    const wallsBtn = [...d.querySelectorAll('[data-el]')].find((b) => b.getAttribute('data-el') === 'walls') as HTMLElement;
    assert.ok(wallsBtn, 'walls element listed: ' + [...d.querySelectorAll('[data-el]')].map((b) => b.getAttribute('data-el')).join(','));
    wallsBtn.click();
    await until(() => d.querySelectorAll('.card').length > 0, 'cards');

    // camera and gallery buttons exist on every item
    const cards = [...d.querySelectorAll('.card')];
    assert.ok(cards.every((c) => c.querySelectorAll('.photos label.pbtn').length === 2));
    const inputs = cards[0].querySelectorAll('.photos input[type=file]');
    assert.equal(inputs[0].getAttribute('capture'), 'environment', 'camera button opens the rear camera');
    assert.equal(inputs[1].getAttribute('capture'), null, 'upload button opens the file chooser');
    assert.match(inputs[0].getAttribute('accept')!, /image\/jpeg.*image\/png.*image\/webp/);

    // choose -> preview (nothing sent yet) -> send
    choose(w, d, 0);
    await until(() => !!d.querySelector('.preview img'), 'preview');
    assert.equal(storage.inner.objects.size, 0, 'nothing uploaded before pressing Send');
    (d.querySelector('.photos button.primary') as HTMLElement).click();
    await until(() => d.querySelectorAll('.thumb').length === 1 && /сохранено/.test(d.querySelector('.photos .saved')?.textContent ?? ''), 'thumb after upload');
    assert.equal(storage.inner.objects.size, 1);

    // second photo on the same item (gallery button)
    choose(w, d, 1);
    await until(() => !!d.querySelector('.preview img'), 'preview 2');
    (d.querySelector('.photos button.primary') as HTMLElement).click();
    await until(() => d.querySelectorAll('.card .thumb').length === 2, 'second thumb');

    // same compressed bytes again are refused with a clear message... (hook returns different random bytes, so force duplicate)
    const keep = w.localStorage.getItem('yle.v1');
    w.close();

    // --- reload: photos are still there and open from private storage with the case token ---
    const dom2 = await open(keep);
    const w2 = dom2.window as any; const d2 = w2.document as Document;
    [...d2.querySelectorAll('button')].find((b) => b.textContent?.includes('Продолжить'))!.click();
    await until(() => d2.querySelectorAll('.el').length > 0, 'resume');
    ([...d2.querySelectorAll('.el')].find((b) => b.textContent?.includes('Стены')) as HTMLElement).click();
    await until(() => d2.querySelectorAll('.card .thumb').length === 2, 'thumbs after reload');
    await until(() => [...d2.querySelectorAll('.thumb img')].every((i) => (i as HTMLImageElement).getAttribute('src')?.startsWith('blob:')), 'thumb images loaded');

    // full view
    (d2.querySelector('.thumb') as HTMLElement).click();
    await until(() => !!d2.querySelector('.viewer img[src^="blob:"]'), 'viewer image');
    assert.ok(d2.querySelector('.viewer[role=dialog]'));
    // close, reopen, delete
    ([...d2.querySelectorAll('.viewer button')].find((b) => b.textContent === 'Закрыть') as HTMLElement).click();
    assert.equal(d2.querySelector('.viewer'), null);
    (d2.querySelector('.thumb') as HTMLElement).click();
    await until(() => !!d2.querySelector('.viewer'), 'viewer again');
    ([...d2.querySelectorAll('.viewer button')].find((b) => b.classList.contains('danger')) as HTMLElement).click();
    await until(() => d2.querySelectorAll('.card .thumb').length === 1 && !d2.querySelector('.viewer'), 'deleted');
    assert.equal(storage.inner.objects.size, 1, 'deleted photo removed from storage');

    // --- error messages: storage down, file cannot be opened by the browser ---
    storage.failPut = true;
    choose(w2, d2, 0);
    await until(() => !!d2.querySelector('.preview img'), 'preview 3');
    (d2.querySelector('.photos button.primary') as HTMLElement).click();
    await until(() => /недоступно/.test(d2.querySelector('.photos .saved.err')?.textContent ?? ''), 'storage down message');
    assert.equal(d2.querySelectorAll('.card .thumb').length, 1, 'failed upload shows no thumbnail');
    storage.failPut = false;
    (d2.querySelector('.photos button.link') as HTMLElement).click(); // cancel
    compressMode = 'fail';
    choose(w2, d2, 0);
    await until(() => /HEIC/.test(d2.querySelector('.photos .saved.err')?.textContent ?? ''), 'undecodable file message');
    w2.close();
  } finally {
    server.close();
    if (caseId) {
      const r = await pool.query('select property_id from public.inspection_cases where id = $1', [caseId]);
      await pool.query('delete from public.inspection_cases where id = $1', [caseId]);
      if (r.rows[0]) await pool.query('delete from public.properties where id = $1', [r.rows[0].property_id]);
    }
    await pool.end();
  }
});
