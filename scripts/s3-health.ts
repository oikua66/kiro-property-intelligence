// Release health check of the private object storage (runs in the Vercel build with the deployment's own settings).
// Writes, reads and deletes one tiny synthetic object under this environment's prefix. Prints only the result:
// provider error name and HTTP status, never keys, values or content. Never fails the build.
import { randomUUID } from 'node:crypto';
import { selectEvidenceStorage } from '../modules/inspection-case/evidence';
import { materialKey } from '../modules/inspection-case/evidence/storage';

(async () => {
  try {
    const choice = selectEvidenceStorage(process.env);
    if (!choice.storage) { console.log(`s3 health: not configured (${choice.reason ?? 'no storage'})`); return; }
    const key = materialKey(randomUUID(), randomUUID(), 'pdf');
    const step = async (name: string, f: () => Promise<unknown>) => {
      try { await f(); console.log(`s3 health: ${name} ok`); return true; } catch (e) { console.log(`s3 health: ${name} FAILED ${e instanceof Error ? e.message : 'unknown'}`); return false; }
    };
    console.log(`s3 health: scope ${choice.storage.backend}`);
    if (await step('put', () => choice.storage!.put(key, Buffer.from('%PDF-health'), 'application/pdf'))) {
      await step('get', () => choice.storage!.get(key));
      await step('delete', () => choice.storage!.delete(key));
    }
  } catch (e) { console.log(`s3 health: error ${e instanceof Error ? e.name : 'unknown'}`); }
})();
