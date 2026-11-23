import type { Lang } from '../types';

export type TranslationOrigin = 'machine' | 'manual';
export type TranslationKind = 'question' | 'answer';

/** Server-side port. Implementations never run in the browser and never expose their credentials. */
export interface TranslationProvider {
  readonly name: string;   // stored with every machine translation, e.g. 'openai'
  readonly model: string;
  translate(input: { text: string; from: Lang; to: Lang; kind: TranslationKind }): Promise<string>;
}

export interface TranslationView {
  id: string;
  answerId: string | null; // null = translation of the question text
  sourceLang: Lang;
  targetLang: Lang;
  text: string;
  origin: TranslationOrigin;
  provider: string | null;
  createdAt: string;
  stale: boolean;          // the original was edited after this translation was made
}

/** Why automatic translation is not available. Shown to the user; it is never replaced by a fake translation. */
export class TranslationNotConfiguredError extends Error {}
export class TranslationUnavailableError extends Error {}
export class TranslationLimitError extends Error {}

export const MAX_TRANSLATION_CHARS = 4000;
export const MAX_TRANSLATIONS_PER_QUESTION = 40;
export const MAX_MACHINE_TRANSLATIONS_PER_CASE = 60;
