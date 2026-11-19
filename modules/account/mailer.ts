import type { AuthMailer, UiLang } from './types';

/** Test mailer: keeps messages in memory. Never logs. */
export class MemoryMailer implements AuthMailer {
  readonly name = 'memory';
  readonly sent: Array<{ to: string; link: string; lang: UiLang }> = [];
  async sendSignInLink(to: string, link: string, lang: UiLang): Promise<void> { this.sent.push({ to, link, lang }); }
  lastLinkFor(to: string): string | undefined { return [...this.sent].reverse().find((m) => m.to === to)?.link; }
}

/**
 * Local development only: prints the sign-in link (not the address) to the server console so a developer can open it.
 * Refused on Vercel and in production: there it would leak a credential into platform logs.
 */
export class DevConsoleMailer implements AuthMailer {
  readonly name = 'dev-console';
  constructor(private readonly print: (s: string) => void = (s) => console.log(s)) {}
  async sendSignInLink(_to: string, link: string): Promise<void> { this.print(`[dev only] sign-in link: ${link}`); }
}

export function selectMailer(env: NodeJS.ProcessEnv = process.env): { mailer: AuthMailer | null; reason?: string } {
  const choice = (env.AUTH_MAILER ?? '').trim();
  if (choice === 'dev-console') {
    if (env.VERCEL || env.VERCEL_ENV || env.NODE_ENV === 'production') return { mailer: null, reason: 'dev-console mailer is refused on Vercel and in production' };
    return { mailer: new DevConsoleMailer() };
  }
  // A real transactional mailer is a new processor and a new secret: owner decision (v0.3 06 §3, O1).
  return { mailer: null, reason: choice ? `unknown AUTH_MAILER ${choice}` : 'no mailer configured' };
}
