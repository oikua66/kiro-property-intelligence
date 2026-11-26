// K-027: the state of a seller question follows what is already known. Nothing is stored: it is derived from the stored
// question, its seller answers and the checklist of the visit, so a value entered once is used everywhere.
//   answered   the seller answered (a claim of the seller, never a verified fact)
//   no_answer  the buyer marked «the seller did not answer»
//   observed   every checklist item the question is about was checked at the visit (the buyer's own observation)
//   partial    some of those items were checked, or only a note was written: NOT treated as complete
//   open       nothing known yet
// The question is about: its linked item, else the element the AI gave it, else the element whose items share the most
// word stems with the question text (language independent, no word lists).
export interface QItemLite { id: string; element: string | null; status: string; comment: string; title: string; guidance?: string }
export interface QLite { text: string; itemId: string | null; status: string; answers: unknown[] }
export interface PlanQuestion { text: string; element?: string | null }
export interface QObservation { title: string; status: string; comment: string }
export interface QState { kind: 'answered' | 'no_answer' | 'observed' | 'partial' | 'open'; done: number; total: number; element: string | null; observations: QObservation[] }

const stems = (t: string): Set<string> => new Set((t.toLowerCase().match(/[\p{L}]{4,}/gu) ?? []).map((w) => w.slice(0, 5)));

export function questionElement(q: QLite, items: QItemLite[], plan: PlanQuestion[], labels: Record<string, string> = {}): string | null {
  if (q.itemId) { const it = items.find((i) => i.id === q.itemId); return it ? (it.element ?? 'general') : null; }
  const hit = plan.find((p) => p.element && String(p.text).slice(0, 1000) === q.text);
  if (hit?.element) return hit.element;
  const qs = stems(q.text);
  if (!qs.size) return null;
  let best: string | null = null, bestScore = 0;
  const elements = [...new Set(items.map((i) => i.element ?? 'general'))];
  for (const e of elements) {
    const text = `${labels[e] ?? ''} ${items.filter((i) => (i.element ?? 'general') === e).map((i) => `${i.title} ${i.guidance ?? ''}`).join(' ')}`;
    const es = stems(text);
    let score = 0; for (const s of qs) if (es.has(s)) score++;
    if (score > bestScore) { bestScore = score; best = e; }
  }
  return bestScore >= 2 ? best : null; // one shared stem is not enough to say what a question is about
}

export function deriveQuestionState(q: QLite, items: QItemLite[], plan: PlanQuestion[] = [], labels: Record<string, string> = {}): QState {
  const empty = { done: 0, total: 0, element: null as string | null, observations: [] as QObservation[] };
  if (q.answers.length) return { kind: 'answered', ...empty };
  if (q.status === 'no_answer') return { kind: 'no_answer', ...empty };
  const element = questionElement(q, items, plan, labels);
  const about = q.itemId ? items.filter((i) => i.id === q.itemId) : element ? items.filter((i) => (i.element ?? 'general') === element) : [];
  if (!about.length) return { kind: 'open', ...empty, element };
  const done = about.filter((i) => i.status !== 'not_checked').length;
  const observations = about.filter((i) => i.status !== 'not_checked' || i.comment.trim()).map((i) => ({ title: i.title, status: i.status, comment: i.comment.trim() }));
  const noted = about.some((i) => i.comment.trim());
  const kind = done === about.length ? 'observed' : (done > 0 || noted ? 'partial' : 'open');
  return { kind, done, total: about.length, element, observations };
}
