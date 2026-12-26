// The site's share of the account's free Workers AI allowance (src/share.js), and what a person sees when it is used up.
import { Database } from 'bun:sqlite';
import { describe, expect, test } from 'bun:test';
import { AiShare, aboutNeurons, sharedAI } from '../src/share.js';
import { FALLBACK_MODEL, TRANSLATE_MODEL, usedUp } from '../src/translate.js';
import { call, fakeAI, fakeCache } from './helpers.js';

const CLOUDFLARE = '4006: you have used up your daily free allocation of 10,000 neurons, please upgrade to Cloudflare\'s Workers Paid plan';

// The real AiShare class on a real SQLite database, behind the shape of a Durable Object namespace.
const fakeShare = () => {
  const db = new Database(':memory:');
  const object = new AiShare({ storage: { sql: { exec: (q, ...args) => db.query(q).all(...args) } } });
  return {
    spent: (day) => db.query('SELECT neurons FROM spent WHERE day = ?').get(day)?.neurons ?? 0,
    idFromName: (name) => name,
    get: () => ({ fetch: (url, init) => object.fetch(new Request(url, init)) }),
  };
};
const today = () => new Date().toISOString().slice(0, 10);
const input = { messages: [{ role: 'user', content: 'a'.repeat(300) }], max_tokens: 100 };
const about = aboutNeurons(TRANSLATE_MODEL, input);

describe('the share', () => {
  test('stops when the budget is reached, and starts again the next day', async () => {
    const AI = fakeAI();
    const AI_SHARE = fakeShare();
    let now = Date.parse('2026-12-25T10:00:00Z');
    const ai = sharedAI({ AI, AI_SHARE, AI_SHARE_NEURONS: String(about * 1.5) }, { now: () => now });
    await ai.run(TRANSLATE_MODEL, input);
    await ai.run(TRANSLATE_MODEL, input);
    await expect(ai.run(TRANSLATE_MODEL, input)).rejects.toThrow('daily free allocation');
    expect(AI.calls.length).toBe(2);
    expect(AI_SHARE.spent('2026-12-25')).toBeCloseTo(about * 2); // the refused call is not counted
    now = Date.parse('2026-12-26T00:00:01Z');
    await ai.run(TRANSLATE_MODEL, input);
    expect(AI.calls.length).toBe(3);
  });

  test('calls at the same time cannot all take the last part', async () => {
    const AI = fakeAI();
    const ai = sharedAI({ AI, AI_SHARE: fakeShare(), AI_SHARE_NEURONS: String(about * 0.5) });
    const done = await Promise.allSettled([1, 2, 3].map(() => ai.run(TRANSLATE_MODEL, input)));
    expect(done.filter((d) => d.status === 'fulfilled').length).toBe(1);
  });

  test('counts what the answer used, and nothing for a call that failed', async () => {
    const AI_SHARE = fakeShare();
    const env = { AI_SHARE, AI_SHARE_NEURONS: '1000' };
    await sharedAI({ ...env, AI: fakeAI({ response: 'x', usage: { prompt_tokens: 100, completion_tokens: 10 } }) }).run(TRANSLATE_MODEL, input);
    const used = 100 * 0.031876 + 10 * 0.050488;
    expect(AI_SHARE.spent(today())).toBeCloseTo(used);
    await expect(sharedAI({ ...env, AI: { run: async () => { throw new Error('down'); } } }).run(TRANSLATE_MODEL, input)).rejects.toThrow('down');
    expect(AI_SHARE.spent(today())).toBeCloseTo(used);
  });

  test('a model with no known price is counted high', () => {
    expect(aboutNeurons('@cf/new/model', input)).toBeGreaterThan(about);
  });

  test('both models have their own price', () => {
    for (const model of [TRANSLATE_MODEL, FALLBACK_MODEL]) expect(aboutNeurons(model, input)).not.toBe(aboutNeurons('@cf/new/model', input));
  });

  test('a counter that is down does not stop translations', async () => {
    const down = { idFromName: (n) => n, get: () => ({ fetch: async () => { throw new Error('down'); } }) };
    const r = await call('/api/translate?q=hello&to=sl', { env: { AI_SHARE: down, AI_SHARE_NEURONS: '1000' } });
    expect(r.status).toBe(200);
  });
});

describe('when the free AI is used up', () => {
  const empty = () => ({ calls: 0, async run() { this.calls++; throw new Error(CLOUDFLARE); } });

  test('the page says so and when it is back, with no "Try again"', async () => {
    const ai = empty();
    const r = await call('/?q=hello&to=sl', { ai });
    expect(r.status).toBe(429);
    expect(Number(r.headers.get('retry-after'))).toBeGreaterThan(0);
    const html = await r.text();
    expect(html).toContain('free translations are used up');
    expect(html).toContain('00:00 UTC');
    expect(html).toContain('>hello</textarea>');
    expect(html).not.toContain('Try again');
    expect(html).not.toContain('Workers Paid');
    expect(ai.calls).toBe(1); // the second model has the same allowance
  });

  test('the API answers 429 with Retry-After, and nothing is cached', async () => {
    const cache = fakeCache();
    const r = await call('/api/translate?q=hello&to=sl', { ai: empty(), cache });
    expect(r.status).toBe(429);
    expect(Number(r.headers.get('retry-after'))).toBeLessThanOrEqual(86_400);
    expect((await r.json()).error).toContain('used up');
    expect(cache.store.size).toBe(0);
  });

  test("the site's own share gives the same answer, and a kept translation still works", async () => {
    const cache = fakeCache();
    const ai = fakeAI();
    await call('/api/translate?q=hello&to=sl', { ai, cache });
    const env = { AI_SHARE: fakeShare(), AI_SHARE_NEURONS: '1' };
    await call('/api/translate?q=first&to=sl', { ai, cache, env }); // reaches the share
    expect((await call('/api/translate?q=other&to=sl', { ai, cache, env })).status).toBe(429);
    expect((await call('/api/translate?q=hello&to=sl', { ai, cache, env })).status).toBe(200);
    expect(ai.calls.length).toBe(2);
  });

  test('the wait is counted to midnight UTC', () => {
    expect(usedUp(Date.parse('2026-12-25T12:00:00Z'))).toMatchObject({ status: 429, retryAfter: 43_200 });
    expect(usedUp(Date.parse('2026-12-25T12:00:00Z')).error).toContain('in about 12 hours');
    expect(usedUp(Date.parse('2026-12-25T23:00:00Z')).error).toContain('in about an hour');
    expect(usedUp(Date.parse('2026-12-25T23:50:00Z')).error).toContain('in less than an hour');
  });
});
