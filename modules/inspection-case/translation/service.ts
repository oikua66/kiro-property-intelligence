import type { Lang } from '../types';
import { ValidationError } from '../types';
import type { QuestionRepository, SellerQuestionView } from '../questions/types';
import {
  MAX_MACHINE_TRANSLATIONS_PER_CASE, MAX_TRANSLATION_CHARS, TranslationLimitError, TranslationNotConfiguredError,
  type TranslationProvider,
} from './types';

export interface TranslationServiceOptions {
  provider: TranslationProvider | null;
  dailyCharLimit: number; // spending cap in source characters per UTC day, enforced from the database
  notConfiguredReason?: string;
}

/**
 * Orchestrates translation of a question or an answer. Originals are never changed.
 * Without a provider nothing is faked: the caller gets TranslationNotConfiguredError and can still save a manual translation.
 */
export class TranslationService {
  constructor(private readonly repo: QuestionRepository, private readonly opts: TranslationServiceOptions) {}

  get configured(): boolean { return this.opts.provider !== null; }

  async translate(input: { questionId: string; answerId?: string | null; to: Lang }): Promise<SellerQuestionView> {
    const provider = this.opts.provider;
    if (!provider) throw new TranslationNotConfiguredError(this.opts.notConfiguredReason ?? 'translation is not configured');
    const subject = await this.repo.getSubject(input.questionId, input.answerId ?? null);
    if (subject.lang === input.to) throw new ValidationError('the text is already in this language');

    // spending cap: per case and per day, counted from stored machine translations
    const usage = await this.repo.translationUsage(subject.caseId);
    if (usage.caseMachineCount >= MAX_MACHINE_TRANSLATIONS_PER_CASE) throw new TranslationLimitError('translation limit for this case is reached');
    if (usage.dayMachineChars + subject.text.length > this.opts.dailyCharLimit) throw new TranslationLimitError('daily translation limit is reached');

    const text = await provider.translate({ text: subject.text, from: subject.lang, to: input.to, kind: subject.kind });
    return this.repo.addTranslation({
      questionId: input.questionId, answerId: input.answerId ?? null, sourceLang: subject.lang, targetLang: input.to,
      text, origin: 'machine', provider: provider.name, model: provider.model, expectedSha: subject.sha256,
    });
  }

  /** A person's own translation or a correction. Needs no provider and costs nothing. */
  async setManual(input: { questionId: string; answerId?: string | null; to: Lang; text: string }): Promise<SellerQuestionView> {
    const text = typeof input.text === 'string' ? input.text.replace(/\r\n/g, '\n').trim() : '';
    if (!text) throw new ValidationError('text must not be empty');
    if (text.length > MAX_TRANSLATION_CHARS) throw new ValidationError(`text must be at most ${MAX_TRANSLATION_CHARS} characters`);
    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/.test(text)) throw new ValidationError('text contains invalid characters');
    const subject = await this.repo.getSubject(input.questionId, input.answerId ?? null);
    if (subject.lang === input.to) throw new ValidationError('the text is already in this language');
    return this.repo.addTranslation({
      questionId: input.questionId, answerId: input.answerId ?? null, sourceLang: subject.lang, targetLang: input.to, text, origin: 'manual',
    });
  }
}
