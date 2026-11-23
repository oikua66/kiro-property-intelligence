import { del, get, head, put } from '@vercel/blob';
import { assertSafeKey, type EvidenceStorage } from './storage';
import { StorageUnavailableError } from '../types';

/**
 * Vercel PRIVATE Blob adapter. Objects have no public URL: they are read only through get() with the
 * server credential (OIDC on Vercel, or BLOB_READ_WRITE_TOKEN). Credentials never leave the server.
 * The Blob store itself must be created with access = private.
 */
export class VercelBlobEvidenceStorage implements EvidenceStorage {
  readonly backend = 'vercel-blob-private';

  async put(key: string, bytes: Buffer, contentType: string): Promise<void> {
    assertSafeKey(key);
    try {
      await put(key, bytes, { access: 'private', contentType, addRandomSuffix: false, allowOverwrite: false, cacheControlMaxAge: 60 });
    } catch (e) {
      throw new StorageUnavailableError(`blob put failed: ${e instanceof Error ? e.name : 'unknown'}`);
    }
  }

  async get(key: string): Promise<{ bytes: Buffer; contentType: string } | null> {
    assertSafeKey(key);
    try {
      const r = await get(key, { access: 'private', useCache: false });
      if (!r || r.statusCode !== 200) return null;
      return { bytes: Buffer.from(await new Response(r.stream).arrayBuffer()), contentType: r.blob.contentType };
    } catch (e) {
      if (e instanceof Error && e.name === 'BlobNotFoundError') return null;
      throw new StorageUnavailableError(`blob get failed: ${e instanceof Error ? e.name : 'unknown'}`);
    }
  }

  async delete(key: string): Promise<void> {
    assertSafeKey(key);
    try { await del(key); } catch (e) {
      if (e instanceof Error && e.name === 'BlobNotFoundError') return;
      throw new StorageUnavailableError(`blob delete failed: ${e instanceof Error ? e.name : 'unknown'}`);
    }
  }

  async exists(key: string): Promise<boolean> {
    assertSafeKey(key);
    try { await head(key); return true; } catch (e) {
      if (e instanceof Error && e.name === 'BlobNotFoundError') return false;
      throw new StorageUnavailableError(`blob head failed: ${e instanceof Error ? e.name : 'unknown'}`);
    }
  }
}
