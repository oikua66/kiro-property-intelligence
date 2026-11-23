import { S3ConfigError, S3EvidenceStorage, s3ConfigFromEnv } from './s3';
import type { EvidenceStorage } from './storage';
import { VercelBlobEvidenceStorage } from './vercel-blob';

export interface StorageChoice {
  storage: EvidenceStorage | null;
  reason?: string; // why there is no storage; logged, never sent to the browser
}

/**
 * Chooses the photo store from server configuration.
 *  - EVIDENCE_STORAGE=ovh-s3       -> OVHcloud S3 only; an invalid S3 configuration means NO storage (never a fallback).
 *  - EVIDENCE_STORAGE=vercel-blob  -> legacy Vercel Private Blob.
 *  - EVIDENCE_STORAGE unset        -> legacy behaviour (Vercel Blob when its variables exist), kept for old deployments.
 */
export function selectEvidenceStorage(env: NodeJS.ProcessEnv = process.env, make: { s3?: typeof S3EvidenceStorage.fromConfig } = {}): StorageChoice {
  const mode = (env.EVIDENCE_STORAGE ?? '').trim().toLowerCase();
  if (mode === 'ovh-s3') {
    try {
      return { storage: (make.s3 ?? S3EvidenceStorage.fromConfig)(s3ConfigFromEnv(env)) };
    } catch (e) {
      return { storage: null, reason: e instanceof S3ConfigError ? e.message : 'S3 storage could not be created' };
    }
  }
  const hasBlob = Boolean(env.BLOB_READ_WRITE_TOKEN || env.BLOB_STORE_ID);
  if (mode === 'vercel-blob' || (mode === '' && hasBlob)) {
    return hasBlob ? { storage: new VercelBlobEvidenceStorage() } : { storage: null, reason: 'Vercel Blob is not configured' };
  }
  if (mode === '') return { storage: null, reason: 'EVIDENCE_STORAGE is not set' };
  return { storage: null, reason: 'unknown EVIDENCE_STORAGE' };
}
