import { UUID_RE } from '../auth';
import { parseLang } from '../profile';
import { ValidationError, type Lang } from '../types';
import { MAX_ANSWER_CHARS, MAX_QUESTION_CHARS, type AnswerSource, type QuestionPriority } from './types';

const PRIORITIES: QuestionPriority[] = ['low', 'normal', 'high'];
const SOURCES: AnswerSource[] = ['typed', 'voice', 'document'];

// Control characters (except tab/newline) are never useful in a question and can hide content.
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;

function cleanText(v: unknown, field: string, max: number): string {
  if (typeof v !== 'string') throw new ValidationError(`${field} must be a string`);
  const t = v.replace(/\r\n/g, '\n').trim();
  if (!t) throw new ValidationError(`${field} must not be empty`);
  if (t.length > max) throw new ValidationError(`${field} must be at most ${max} characters`);
  if (CONTROL.test(t)) throw new ValidationError(`${field} contains invalid characters`);
  return t;
}

export const parseQuestionText = (v: unknown): string => cleanText(v, 'text', MAX_QUESTION_CHARS);
export const parseAnswerText = (v: unknown): string => cleanText(v, 'text', MAX_ANSWER_CHARS);

export function parsePriority(v: unknown, fallback: QuestionPriority = 'normal'): QuestionPriority {
  if (v === undefined || v === null) return fallback;
  if (!PRIORITIES.includes(v as QuestionPriority)) throw new ValidationError('priority must be low, normal or high');
  return v as QuestionPriority;
}

export function parseSource(v: unknown): AnswerSource {
  if (v === undefined || v === null) return 'typed';
  if (!SOURCES.includes(v as AnswerSource)) throw new ValidationError('source must be typed, voice or document');
  return v as AnswerSource;
}

export function parseItemId(v: unknown): string | null {
  if (v === null || v === undefined || v === '') return null;
  if (typeof v !== 'string' || !UUID_RE.test(v)) throw new ValidationError('item_id must be a UUID');
  return v;
}

export function parseVersion(v: unknown): number | undefined {
  if (v === undefined || v === null) return undefined;
  if (!Number.isInteger(v) || (v as number) < 1) throw new ValidationError('expected_version must be a positive integer');
  return v as number;
}

export { parseLang };
export type { Lang };
