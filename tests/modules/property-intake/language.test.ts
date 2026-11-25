import test from 'node:test';
import assert from 'node:assert/strict';
import { sourcesInOtherLanguage, wrongLanguage } from '../../../modules/property-intake/localize';

// K-026: language guard without a list of bad words: script, alphabet and function-word signals
test('Russian session: other scripts, Serbian letters and Serbian sentences are wrong; names and units are fine', () => {
  assert.equal(wrongLanguage('Квартира с видом на парк, 58 м², этаж 5', 'ru'), false);
  assert.equal(wrongLanguage('Улица Vinogradska 14, Крагуевац, цена 118 000 EUR', 'ru'), false);
  assert.equal(wrongLanguage('Central heating', 'ru'), true);
  assert.equal(wrongLanguage('Кућа је обновљена и није влажна', 'ru'), true);
  assert.equal(wrongLanguage('Дом јесте обновлен', 'ru'), true);
  assert.equal(wrongLanguage('Это дом, который был отремонтирован', 'ru'), false);
});

test('English, Serbian and Hebrew sessions', () => {
  assert.equal(wrongLanguage('The house is not renovated and the cellar is damp', 'en'), false);
  assert.equal(wrongLanguage('Kuća je obnovljena i nije vlažna', 'en'), true);
  assert.equal(wrongLanguage('Ремонт: полностью', 'en'), true);
  assert.equal(wrongLanguage('Kuća je obnovljena, ali podrum nije suv', 'sr'), false);
  assert.equal(wrongLanguage('The cellar is damp and the roof is not insulated', 'sr'), true);
  assert.equal(wrongLanguage('הבית שופץ ואין בו רטיבות', 'he'), false);
  assert.equal(wrongLanguage('הבית עם central heating', 'he'), true);
  assert.equal(wrongLanguage('Дом в Крагуеваце', 'he'), true);
});

test('documents in another language switch the full model check on', () => {
  assert.equal(sourcesInOtherLanguage([{ lang: 'sr' }, { lang: null }], 'ru'), true);
  assert.equal(sourcesInOtherLanguage([{ lang: 'sr' }], 'sr'), false);
  assert.equal(sourcesInOtherLanguage([{ lang: null }], 'en'), false);
});
