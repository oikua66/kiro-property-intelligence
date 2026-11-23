// K-018 rework 2: a database that has not received migration 20261120000000_hebrew_lang_v0_1 refuses lang 'he'
// with a CHECK violation (SQLSTATE 23514 on a *_lang_check constraint). Handlers answer 503 language_not_ready,
// so the page says it openly instead of storing another language in its place.
export function isLangCheckViolation(e: unknown): boolean {
  const x = e as { code?: string; constraint?: string } | null;
  return !!x && x.code === '23514' && typeof x.constraint === 'string' && /_lang_check$/.test(x.constraint);
}
export const LANG_NOT_READY = { error: 'language_not_ready' } as const;
