import type { Lang } from '../types';
import type { TranslationOrigin, TranslationView } from '../translation/types';

export type QuestionPriority = 'low' | 'normal' | 'high';
export type QuestionStatus = 'open' | 'answered' | 'no_answer';
export type AnswerSource = 'typed' | 'voice' | 'document';

export const MAX_QUESTIONS_PER_CASE = 100;
export const MAX_ANSWERS_PER_QUESTION = 20;
export const MAX_QUESTION_CHARS = 1000;
export const MAX_ANSWER_CHARS = 2000;

/** An answer is always the seller's claim. It is never presented as a verified fact. */
export interface SellerAnswerView {
  id: string;
  questionId: string;
  text: string;
  lang: Lang;
  source: AnswerSource;
  verification: 'seller_claim';
  createdAt: string;
}

export interface SellerQuestionView {
  id: string;
  caseId: string;
  itemId: string | null;
  text: string;
  lang: Lang;
  priority: QuestionPriority;
  status: QuestionStatus;
  version: number;
  createdAt: string;
  updatedAt: string;
  answers: SellerAnswerView[]; // oldest first; the last one is the current claim
  translations: TranslationView[]; // append-only, oldest first; the original text is never replaced
}

export interface QuestionRepository {
  list(caseId: string): Promise<SellerQuestionView[]>;
  create(caseId: string, input: { text: string; itemId?: string | null; priority?: QuestionPriority; lang?: Lang }): Promise<SellerQuestionView>;
  update(id: string, patch: { text?: string; itemId?: string | null; priority?: QuestionPriority }, expectedVersion?: number): Promise<SellerQuestionView>;
  remove(id: string): Promise<void>;
  addAnswer(id: string, input: { text: string; source?: AnswerSource; lang?: Lang }, expectedVersion?: number): Promise<SellerQuestionView>;
  markNoAnswer(id: string, expectedVersion?: number): Promise<SellerQuestionView>;
  /** Case that owns the question, or null (also null for deleted questions). */
  caseIdOf(id: string): Promise<string | null>;
  /** The original text to translate: the question, or one of its answers. */
  getSubject(questionId: string, answerId?: string | null): Promise<TranslationSubject>;
  /** Stores a translation (append-only). expectedSha guards against the original changing meanwhile. */
  addTranslation(input: NewTranslation): Promise<SellerQuestionView>;
  translationUsage(caseId: string): Promise<{ caseMachineCount: number; dayMachineChars: number }>;
}

export interface TranslationSubject {
  caseId: string;
  kind: 'question' | 'answer';
  lang: Lang;
  text: string;
  sha256: string;
}

export interface NewTranslation {
  questionId: string;
  answerId: string | null;
  sourceLang: Lang;
  targetLang: Lang;
  text: string;
  origin: TranslationOrigin;
  provider?: string | null;
  model?: string | null;
  expectedSha?: string;
}
