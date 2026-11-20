import type { Pool } from 'pg';
import type { AuthRuntime } from './access';
import { NeonAuthOtpProvider } from './neon-auth';
import { NeonAccountRepository } from './neon';

export interface AuthConfig { enabled: boolean; reason?: string; appOrigin?: string; neonAuthUrl?: string; secureCookie: boolean }

/**
 * Sign-in is OFF unless AUTH_ENABLED=true, APP_BASE_URL is an absolute http(s) URL and NEON_AUTH_BASE_URL is set
 * (Neon Auth enabled on the branch, email OTP on, magic link off). Enable only after migration 20261119000000 is
 * applied to the target database (owner approval). AUTH_INSECURE_COOKIE=true is allowed only for a localhost base URL.
 * No mailer and no e-mail secret here: Neon Auth sends the codes.
 */
export function authConfig(env: NodeJS.ProcessEnv = process.env): AuthConfig {
  const off = (reason: string): AuthConfig => ({ enabled: false, reason, secureCookie: true });
  if ((env.AUTH_ENABLED ?? '').trim().toLowerCase() !== 'true') return off('sign-in is not enabled');
  let url: URL;
  try { url = new URL((env.APP_BASE_URL ?? '').trim()); } catch { return off('APP_BASE_URL is not set'); }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return off('APP_BASE_URL must be http(s)');
  const local = ['localhost', '127.0.0.1'].includes(url.hostname);
  if (url.protocol === 'http:' && !local) return off('APP_BASE_URL must use https outside localhost');
  const insecure = (env.AUTH_INSECURE_COOKIE ?? '').trim().toLowerCase() === 'true';
  if (insecure && !local) return off('AUTH_INSECURE_COOKIE is allowed only for localhost');
  let na: URL;
  try { na = new URL((env.NEON_AUTH_BASE_URL ?? '').trim()); } catch { return off('NEON_AUTH_BASE_URL is not set'); }
  if (na.protocol !== 'https:' && !['localhost', '127.0.0.1'].includes(na.hostname)) return off('NEON_AUTH_BASE_URL must use https');
  return { enabled: true, appOrigin: url.origin, neonAuthUrl: na.toString(), secureCookie: !insecure };
}

/** Runtime from process.env, or null when sign-in is not enabled here. Used by every api/*.ts. */
export function authFromEnv(pool: Pool, env: NodeJS.ProcessEnv = process.env): AuthRuntime | null {
  return createAuthRuntime(pool, authConfig(env));
}

export function createAuthRuntime(pool: Pool, cfg: AuthConfig, fetchImpl?: typeof fetch): AuthRuntime | null {
  if (!cfg.enabled || !cfg.appOrigin || !cfg.neonAuthUrl) return null;
  const accounts = new NeonAccountRepository(pool);
  return {
    provider: new NeonAuthOtpProvider({ baseUrl: cfg.neonAuthUrl, appOrigin: cfg.appOrigin, secureCookie: cfg.secureCookie, fetchImpl }),
    accounts, secureCookie: cfg.secureCookie,
  };
}
