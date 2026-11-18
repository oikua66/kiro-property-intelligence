import {
  DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client,
} from '@aws-sdk/client-s3';
import { StorageUnavailableError } from '../types';
import { MAX_IMAGE_BYTES } from './image';
import { assertSafeKey, type EvidenceStorage } from './storage';

/** Minimal S3 client surface used here; tests inject a fake with the same shape. */
export interface S3Like {
  send(command: unknown, options?: { abortSignal?: AbortSignal }): Promise<any>;
}

export interface S3EvidenceConfig {
  endpoint: string;          // e.g. https://s3.eu-west-par.io.cloud.ovh.net/
  region: string;            // e.g. eu-west-par
  bucket: string;
  projectPrefix: string;     // must be 'kiro-property-intelligence/'
  environment: string;       // e.g. 'development', 'preview'; separates data between deployments
  accessKeyId: string;
  secretAccessKey: string;
  forcePathStyle?: boolean;
  timeoutMs?: number;
}

export const PROJECT_PREFIX = 'kiro-property-intelligence/';
const ENV_RE = /^[a-z][a-z0-9-]{1,30}$/;
const BUCKET_RE = /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/;
const REGION_RE = /^[a-z0-9-]{2,40}$/;
// Only OVHcloud Object Storage endpoints are accepted: a typo or a pasted foreign endpoint fails at start-up.
const OVH_HOST_RE = /^s3\.[a-z0-9-]+\.io\.cloud\.ovh\.net$/;

export class S3ConfigError extends Error {}

/** Validates configuration. Secrets are checked for presence only and never echoed in errors. */
export function validateS3Config(c: Partial<S3EvidenceConfig>): S3EvidenceConfig {
  let url: URL;
  try { url = new URL(String(c.endpoint ?? '')); } catch { throw new S3ConfigError('S3_ENDPOINT is not a valid URL'); }
  if (url.protocol !== 'https:') throw new S3ConfigError('S3_ENDPOINT must use https');
  if (!OVH_HOST_RE.test(url.hostname)) throw new S3ConfigError('S3_ENDPOINT must be an OVHcloud Object Storage endpoint');
  if (url.username || url.password || (url.pathname !== '/' && url.pathname !== '') || url.search) throw new S3ConfigError('S3_ENDPOINT must be a bare https origin');
  if (!REGION_RE.test(String(c.region ?? ''))) throw new S3ConfigError('S3_REGION is missing or invalid');
  if (!url.hostname.startsWith(`s3.${c.region}.`)) throw new S3ConfigError('S3_REGION does not match S3_ENDPOINT');
  if (!BUCKET_RE.test(String(c.bucket ?? '')) || String(c.bucket).includes('..')) throw new S3ConfigError('S3_BUCKET is missing or invalid');
  if (c.projectPrefix !== PROJECT_PREFIX) throw new S3ConfigError(`S3_PREFIX must be exactly ${PROJECT_PREFIX}`);
  if (!ENV_RE.test(String(c.environment ?? ''))) throw new S3ConfigError('S3_ENVIRONMENT is missing or invalid');
  if (!c.accessKeyId || !c.secretAccessKey) throw new S3ConfigError('S3 credentials are not configured');
  return {
    endpoint: url.origin, region: String(c.region), bucket: String(c.bucket), projectPrefix: PROJECT_PREFIX,
    environment: String(c.environment), accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey,
    forcePathStyle: Boolean(c.forcePathStyle), timeoutMs: c.timeoutMs ?? 15_000,
  };
}

/** Reads configuration from server environment variables (names only are documented; values are secrets). */
export function s3ConfigFromEnv(env: NodeJS.ProcessEnv = process.env): S3EvidenceConfig {
  return validateS3Config({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION,
    bucket: env.S3_BUCKET,
    projectPrefix: env.S3_PREFIX,
    environment: env.S3_ENVIRONMENT,
    accessKeyId: env.S3_ACCESS_KEY_ID,
    secretAccessKey: env.S3_SECRET_ACCESS_KEY,
    forcePathStyle: env.S3_FORCE_PATH_STYLE === 'true',
  });
}

function status(e: unknown): number | undefined {
  return (e as { $metadata?: { httpStatusCode?: number } })?.$metadata?.httpStatusCode;
}
function name(e: unknown): string {
  return e instanceof Error ? e.name : typeof (e as { name?: unknown })?.name === 'string' ? String((e as { name: string }).name) : 'unknown';
}
/** A missing OBJECT only. A missing bucket, a denied request or a provider error is never "not found". */
function isMissingObject(e: unknown): boolean {
  const n = name(e);
  if (n === 'NoSuchBucket' || n === 'AccessDenied' || n === 'Forbidden') return false;
  const s = status(e);
  if (s !== undefined && s !== 404) return false; // e.g. 403 on HEAD (no body) must not look like "missing"
  return n === 'NoSuchKey' || n === 'NotFound' || s === 404;
}
/** Error for callers and logs: provider error name and HTTP status only, never keys, bodies or credentials. */
function failure(op: string, e: unknown): StorageUnavailableError {
  const s = status(e);
  return new StorageUnavailableError(`s3 ${op} failed: ${name(e)}${s ? ` (${s})` : ''}`);
}

/**
 * OVHcloud S3 adapter for EvidenceStorage.
 * - Objects live under `<bucket>/kiro-property-intelligence/<environment>/<logical key>`; the logical key is the
 *   EvidenceService key (`cases/<case>/<evidence>.<ext>`), validated by assertSafeKey (no traversal, no other prefixes).
 * - No ACL is sent and no public URL is ever produced: access is private and server-side only.
 * - `backend` includes bucket and scope, so rows written by another deployment scope are never served from here.
 */
export class S3EvidenceStorage implements EvidenceStorage {
  readonly backend: string;
  private readonly scope: string;
  private readonly bucket: string;
  private readonly timeoutMs: number;

  constructor(private readonly client: S3Like, config: S3EvidenceConfig) {
    const c = validateS3Config(config);
    this.bucket = c.bucket;
    this.scope = `${c.projectPrefix}${c.environment}/`;
    this.backend = `ovh-s3:${c.bucket}/${this.scope}`;
    this.timeoutMs = c.timeoutMs ?? 15_000;
  }

  /** Builds the provider client. Credentials are passed explicitly: no ambient/default credential chain is used. */
  static fromConfig(config: S3EvidenceConfig): S3EvidenceStorage {
    const c = validateS3Config(config);
    const client = new S3Client({
      endpoint: c.endpoint,
      region: c.region,
      forcePathStyle: c.forcePathStyle,
      credentials: { accessKeyId: c.accessKeyId, secretAccessKey: c.secretAccessKey },
      maxAttempts: 2,
      // S3-compatible stores may reject newer default checksum headers; integrity is checked with our own SHA-256.
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    });
    return new S3EvidenceStorage(client, c);
  }

  /** Full object key. Throws for any key outside the evidence layout. */
  objectKey(key: string): string {
    assertSafeKey(key);
    const full = this.scope + key;
    if (!full.startsWith(this.scope) || full.includes('..') || full.includes('//')) throw new Error('invalid storage key');
    return full;
  }

  private async call<T>(op: string, command: unknown): Promise<T> {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), this.timeoutMs);
    try {
      return await this.client.send(command, { abortSignal: ctl.signal });
    } finally {
      clearTimeout(timer);
    }
  }

  async put(key: string, bytes: Buffer, contentType: string): Promise<void> {
    const Key = this.objectKey(key);
    if (bytes.length > MAX_IMAGE_BYTES) throw new StorageUnavailableError('object is larger than the evidence limit');
    try {
      await this.call('put', new PutObjectCommand({
        Bucket: this.bucket, Key, Body: bytes, ContentType: contentType, ContentLength: bytes.length,
        CacheControl: 'private, no-store',
      }));
    } catch (e) { throw failure('put', e); }
  }

  async get(key: string): Promise<{ bytes: Buffer; contentType: string } | null> {
    const Key = this.objectKey(key);
    let out: any;
    try {
      out = await this.call('get', new GetObjectCommand({ Bucket: this.bucket, Key }));
    } catch (e) {
      if (isMissingObject(e)) return null;
      throw failure('get', e);
    }
    const len = Number(out?.ContentLength);
    if (Number.isFinite(len) && len > MAX_IMAGE_BYTES) throw new StorageUnavailableError('stored object exceeds the evidence limit');
    if (!out?.Body || typeof out.Body.transformToByteArray !== 'function') throw new StorageUnavailableError('s3 get returned no body');
    let body: Uint8Array;
    try { body = await out.Body.transformToByteArray(); } catch (e) { throw failure('get-body', e); }
    if (body.length > MAX_IMAGE_BYTES) throw new StorageUnavailableError('stored object exceeds the evidence limit');
    return { bytes: Buffer.from(body), contentType: String(out.ContentType || 'application/octet-stream') };
  }

  /** Idempotent: a missing object is not an error. Any other failure is reported. */
  async delete(key: string): Promise<void> {
    const Key = this.objectKey(key);
    try {
      await this.call('delete', new DeleteObjectCommand({ Bucket: this.bucket, Key }));
    } catch (e) {
      if (isMissingObject(e)) return;
      throw failure('delete', e);
    }
  }

  /** true / false only for a definite answer. Denied access or provider errors throw instead of returning false. */
  async exists(key: string): Promise<boolean> {
    const Key = this.objectKey(key);
    try {
      await this.call('head', new HeadObjectCommand({ Bucket: this.bucket, Key }));
      return true;
    } catch (e) {
      if (isMissingObject(e)) return false;
      throw failure('head', e);
    }
  }
}
