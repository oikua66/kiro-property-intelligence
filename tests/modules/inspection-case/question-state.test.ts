import test from 'node:test';
import assert from 'node:assert/strict';
import { deriveQuestionState, questionElement, type QItemLite } from '../../../modules/inspection-case/question-state';

const item = (id: string, element: string, status: string, comment = '', title = id, guidance = ''): QItemLite => ({ id, element, status, comment, title, guidance });
const q = (text: string, extra: Record<string, unknown> = {}) => ({ text, itemId: null, status: 'open', answers: [] as unknown[], ...extra });

test('K-027: a question follows the visit: open -> partial -> observed; a seller answer stays a separate state', () => {
  const plan = [{ text: 'Why do the plot areas differ?', element: 'site' }];
  const items = [item('a', 'site', 'not_checked'), item('b', 'site', 'not_checked'), item('c', 'roof', 'not_checked')];
  const question = q('Why do the plot areas differ?');
  assert.equal(deriveQuestionState(question, items, plan).kind, 'open');
  // only a note: not complete
  items[0] = item('a', 'site', 'not_checked', 'fence on the left is new');
  assert.equal(deriveQuestionState(question, items, plan).kind, 'partial');
  // one of two checked: partial, counted
  items[0] = item('a', 'site', 'ok', 'borders match');
  const half = deriveQuestionState(question, items, plan);
  assert.deepEqual([half.kind, half.done, half.total], ['partial', 1, 2]);
  // all checked: the buyer's own observation, not a seller answer
  items[1] = item('b', 'site', 'attention', 'gate is outside the fence');
  const full = deriveQuestionState(question, items, plan);
  assert.deepEqual([full.kind, full.done, full.total, full.observations.length], ['observed', 2, 2, 2]);
  // another element is untouched
  assert.equal(deriveQuestionState(q('Is the roof new?'), items, [{ text: 'Is the roof new?', element: 'roof' }]).kind, 'open');
  // the seller answered: answered wins and is not mixed with observations
  assert.equal(deriveQuestionState({ ...question, answers: [{}] }, items, plan).kind, 'answered');
  assert.equal(deriveQuestionState({ ...question, status: 'no_answer' }, items, plan).kind, 'no_answer');
});

test('K-027: a question linked to one item uses that item only; a question without a link is matched by shared word stems', () => {
  const items = [item('a', 'site', 'ok', '', 'Boundaries and fence', 'Check the boundaries of the plot against the register'), item('b', 'roof', 'not_checked', '', 'Roof covering')];
  assert.equal(deriveQuestionState(q('x', { itemId: 'b' }), items).kind, 'open');
  assert.equal(deriveQuestionState(q('x', { itemId: 'a' }), items).kind, 'observed');
  // no explicit element: two shared stems (bound, plot) are needed
  assert.equal(questionElement(q('Where are the boundaries of the plot exactly?'), items, []), 'site');
  assert.equal(questionElement(q('What is the plot like?'), items, []), null, 'one shared stem is not enough');
  // Hebrew letters count as letters
  const he = [item('h', 'site', 'ok', '', 'גבולות המגרש', 'בדקו את גבולות המגרש מול הנסח')];
  assert.equal(questionElement(q('מהם גבולות המגרש בדיוק'), he, []), 'site');
});
