// Cyrillic into Slovenian, Croatian, Bosnian and Polish goes through English: straight, the live model only changed the letters.
// The model here is a stand-in, so these tests hold the route and the parsing, not the quality of a translation.
import { describe, expect, test } from 'bun:test';
import { needsEnglish, parseModelOutput } from '../src/translate.js';
import { call, fakeAI, fakeCache, userMessage } from './helpers.js';

const UK = 'Добрий вечір, сусіде';
const path = (text, to, from = 'uk') => `/api/translate?q=${encodeURIComponent(text)}&to=${to}&from=${from}`;
const model = () => fakeAI((input) => (input.messages[1].content.startsWith('Target language: English') ? 'LANG: uk\nGood evening, neighbour' : 'LANG: en\nDober večer, sosed'));

describe('Cyrillic into languages that need English in between', () => {
  test('Ukrainian to Slovenian is translated from the English, and says it came from Ukrainian', async () => {
    for (const from of ['uk', 'auto']) {
      const ai = model();
      const r = await (await call(path(UK, 'sl', from), { ai })).json();
      expect(r).toMatchObject({ from: 'uk', to: 'sl', text: 'Dober večer, sosed' });
      expect(ai.calls).toHaveLength(2);
      expect(userMessage(ai, 0)).toContain(UK);
      expect(userMessage(ai, 1)).toContain('Good evening, neighbour');
      expect(userMessage(ai, 1)).toContain('Source language: English');
    }
  });

  test('a repeat costs no call', async () => {
    const [ai, cache] = [model(), fakeCache()];
    await call(path(UK, 'sl'), { ai, cache });
    await call(path(UK, 'sl'), { ai, cache });
    expect(ai.calls).toHaveLength(2);
  });

  test('a step that fails is an error, never the English text', async () => {
    const ai = fakeAI((input, n) => (n === 1 ? 'LANG: uk\nGood evening' : ''));
    const r = await call(path(UK, 'sl'), { ai });
    expect(r.status).toBe(502);
    expect(await r.text()).not.toContain('Good evening');
  });

  test('a model that only repeats the text is asked once, and the answer is an error', async () => {
    const [ai, cache] = [fakeAI(`LANG: uk\n${UK}`), fakeCache()];
    expect((await call(path(UK, 'sl'), { ai, cache })).status).toBe(502);
    expect(ai.calls).toHaveLength(1);
    expect(cache.store.size).toBe(0); // a later try asks the model again
    expect(needsEnglish(UK, 'en', 'sl')).toBe(false); // so the second step can never start the route again
  });

  test('every other pair is still one call', async () => {
    for (const [text, from, to] of [[UK, 'uk', 'en'], [UK, 'uk', 'de'], [UK, 'uk', 'cs'], ['Open on Friday', 'en', 'sl'], ['Dobar dan', 'hr', 'sl'], ['Добар дан, како сте', 'sr', 'hr'], ['Љубљана је леп град', '', 'sl']]) expect(needsEnglish(text, from, to)).toBe(false);
    for (const to of ['sl', 'hr', 'bs', 'pl']) expect(needsEnglish(UK, '', to)).toBe(true);
    expect(needsEnglish('iPhone 17 Pro Max для мами', 'uk', 'sl')).toBe(false); // mostly Latin letters
  });
});

test('an answer that repeats the text before the translation shows only the translation', () => {
  const text = 'Я загубив ключі від квартири.';
  expect(parseModelOutput(`LANG: uk\n${text}\n\nLANG: de\nIch habe die Wohnungsschlüssel verloren.`, text)).toEqual({ lang: 'uk', text: 'Ich habe die Wohnungsschlüssel verloren.' });
  expect(parseModelOutput(`LANG: uk\n${text}`, text).text).toBe(text); // already in the target language
});
