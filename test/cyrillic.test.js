// Cyrillic into Slovenian, Croatian, Bosnian and Polish goes through English: straight, the live model only changed the letters.
// The model here is a stand-in, so these tests hold the route and the parsing, not the quality of a translation.
import { describe, expect, test } from 'bun:test';
import { fixGreetings, needsEnglish, parseModelOutput } from '../src/translate.js';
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

describe('an answer that is still in Cyrillic', () => {
  const RU = 'Я потерял ключи от мой квартиры.';
  // The model that was seen live: into German it only corrects the grammar, into English it translates.
  const repeats = () => fakeAI((input) => {
    const asked = input.messages[1].content;
    if (asked.startsWith('Target language: English')) return 'LANG: ru\nI lost the keys to my apartment.';
    return asked.includes('I lost the keys') ? 'LANG: en\nIch habe meine Wohnungsschlüssel verloren.' : 'LANG: ru\nЯ потерял ключи от моей квартиры.';
  });

  test('is not shown: the text goes through English instead, and only good answers are kept', async () => {
    const [ai, cache] = [repeats(), fakeCache()];
    const r = await (await call(path(RU, 'de', 'ru'), { ai, cache })).json();
    expect(r).toMatchObject({ from: 'ru', to: 'de', text: 'Ich habe meine Wohnungsschlüssel verloren.' });
    expect(ai.calls).toHaveLength(3);
    for (const kept of cache.store.values()) expect((await kept.clone().json()).text).not.toContain('квартиры');
    await call(path(RU, 'de', 'ru'), { ai, cache });
    expect(ai.calls).toHaveLength(3); // a repeat costs no call
  });

  test('is an error when English fails the same way, and is never asked without end', async () => {
    const ai = fakeAI(`LANG: ru\n${RU}`);
    expect((await call(path(RU, 'de', 'ru'), { ai })).status).toBe(502);
    expect(ai.calls).toHaveLength(2);
    expect((await call(path(RU, 'en', 'ru'), { ai: fakeAI(`LANG: ru\n${RU}`) })).status).toBe(502);
  });

  test('is right when the translation only quotes a word', async () => {
    const ai = fakeAI('LANG: en\nSag здравствуйте');
    expect((await (await call(path('Say здравствуйте', 'de', 'en'), { ai })).json()).text).toBe('Sag здравствуйте');
  });

  test('is right for languages written in Cyrillic', async () => {
    const ai = fakeAI('LANG: ru\nЯ загубив ключі.');
    expect((await (await call(path(RU, 'uk', 'ru'), { ai })).json()).text).toBe('Я загубив ключі.');
    expect(ai.calls).toHaveLength(1);
  });
});

describe('greetings the model gets wrong', () => {
  test('are put right in Slovenian and Croatian, also when the answer was kept earlier', async () => {
    const cache = fakeCache();
    for (let i = 0; i < 2; i++) expect((await (await call(path('Good evening', 'sl', 'en'), { ai: fakeAI('LANG: en\nDobri večer'), cache })).json()).text).toBe('Dober večer');
    expect(fixGreetings('Dobri večer, vsi! Dobri dan.', 'sl')).toBe('Dober večer, vsi! Dober dan.');
    for (const wrong of ['Dobro dan', 'Dobri dan', 'Dobra dan', 'Dobre dan']) expect(fixGreetings(`${wrong}, kako ste?`, 'sl')).toBe('Dober dan, kako ste?');
    expect(fixGreetings('Dobré popoldne', 'sl')).toBe('Dober dan');
    expect(fixGreetings('Dobro veče, susjede.', 'hr')).toBe('Dobra večer, susjede.');
  });

  test('"Good day" is not "Good morning" in Slovenian, also from Ukrainian', async () => {
    const model = () => fakeAI((input) => (input.messages[1].content.startsWith('Target language: English') ? 'LANG: uk\nGood day' : 'LANG: en\nDobro jutro'));
    for (const [text, from] of [['Good day', 'en'], ['Добрий день', 'uk'], ['Guten Tag', 'de']]) expect((await (await call(path(text, 'sl', from), { ai: model() })).json()).text).toBe('Dober dan');
    expect(fixGreetings('Dobro jutro, gospa Novak.', 'sl', 'Good day, Mrs Novak.')).toBe('Dober dan, gospa Novak.');
    expect(fixGreetings('Dobro jutro', 'sl', 'Good morning')).toBe('Dobro jutro');
    expect(fixGreetings('Dobro jutro. Dober dan.', 'sl', 'Good morning. Good day.')).toBe('Dobro jutro. Dober dan.');
    expect(fixGreetings('Dobro jutro. Dober dan.', 'sl', 'Добро јутро. Добар дан.')).toBe('Dobro jutro. Dober dan.');
    expect(fixGreetings('Imel dobro dan.', 'sl', 'Had a good day.')).toBe('Imel dobro dan.');
    expect(fixGreetings('Dobro jutro', 'hr', 'Good day')).toBe('Dobro jutro');
    expect(fixGreetings('Imel dobro dan!', 'sl', 'Have a good day!')).toBe('Lep dan želim!');
  });

  test('stay as they are inside a sentence and in other languages', () => {
    expect(fixGreetings('Hvala za tisti Dobri večer.', 'sl')).toBe('Hvala za tisti Dobri večer.');
    expect(fixGreetings('Dobri dnevi pridejo.', 'sl')).toBe('Dobri dnevi pridejo.');
    expect(fixGreetings('Dobro veče, komšija.', 'bs')).toBe('Dobro veče, komšija.');
  });
});

describe('weekdays after "od" and "do" in Slovenian', () => {
  test('are in the genitive, also when the answer was kept earlier', async () => {
    const cache = fakeCache();
    const ai = fakeAI('LANG: en\nOdprto od torek do sobote.');
    for (let i = 0; i < 2; i++) expect((await (await call(path('Open Tuesday to Saturday.', 'sl', 'en'), { ai, cache })).json()).text).toBe('Odprto od torka do sobote.');
    expect(fixGreetings('Od Ponedeljek do petek, od sreda do nedelja, od četrtek do sobota.', 'sl')).toBe('Od Ponedeljka do petka, od srede do nedelje, od četrtka do sobote.');
  });

  test('stay as they are elsewhere', () => {
    for (const right of ['V torek in v soboto.', 'Prihod petek.', 'Od torka do sobote.', 'Do sredine meseca.']) expect(fixGreetings(right, 'sl')).toBe(right);
    expect(fixGreetings('od torek', 'hr')).toBe('od torek');
  });
});
