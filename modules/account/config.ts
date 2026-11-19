import type { Pool } from 'pg';
import type { AuthRuntime } from './access';
import { EmailLinkAuthProvider } from './email-link';
import { selectMailer } from './mailer';
import { NeonAccountRepository } from './neon';
import type { AuthMailer } from './types';

export interface AuthConfig { enabled: boolean; reason?: string; baseUrl?: string; secureCookie: boolean; mailer: AuthMailer | null }

/**
 * Sign-in is OFF unless AUTH_ENABLED=true, APP_BASE_URL is an absolute http(s) URL and a mailer is available.
 * Enable only after migration 20261119000000 is applied to the target database (owner approval).
 * AUTH_INSECURE_COOKIE=true drops the Secure flag, allowed only for a localhost base URL (local http dev server).
 */
export function authConfig(env: NodeJS.ProcessEnv = process.env, mailer?: AuthMailer | null): AuthConfig {
  const off = (reason: string): AuthConfig => ({ enabled: false, reason, secureCookie: true, mailer: null });
  if ((env.AUTH_ENABLED ?? '').trim().toLowerCase() !== 'true') return off('sign-in is not enabled');
  const baseUrl = (env.APP_BASE_URL ?? '').trim();
  let url: URL;
  try { url = new URL(baseUrl); } catch { return off('APP_BASE_URL is not set'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return off('APP_BASE_URL must be http(s)');
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol === 'http:' && !local) return off('APP_BASE_URL must use https outside localhost');
  const insecure = (env.AUTH_INSECURE_COOKIE ?? '').trim().toLowerCase() === 'true';
  if (insecure && !local) return off('AUTH_INSECURE_COOKIE is allowed only for localhost');
  const m = mailer === undefined ? selectMailer(env) : { mailer, reason: mailer ? undefined : 'no mailer' };
  if (!m.mailer) return off(m.reason ?? 'no mailer configured');
  return { enabled: true, baseUrl: url.origin, secureCookie: !insecure, mailer: m.mailer };
}

/** Runtime from process.env, or null when sign-in is not enabled here. Used by every api/*.ts. */
export function authFromEnv(pool: Pool, env: NodeJS.ProcessEnv = process.env): AuthRuntime | null {
  return createAuthRuntime(pool, authConfig(env));
}

/** Builds the runtime from a pool, or null with the reason (the API then answers 503 and the page keeps working). */
export function createAuthRuntime(pool: Pool, cfg: AuthConfig): AuthRuntime | null {
  if (!cfg.enabled || !cfg.mailer || !cfg.baseUrl) return null;
  const accounts = new NeonAccountRepository(pool);
  return { provider: new EmailLinkAuthProvider(accounts, cfg.mailer, { baseUrl: cfg.baseUrl }), accounts, secureCookie: cfg.secureCookie };
}
