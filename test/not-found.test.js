import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { call, fakeAI, fakeCache } from './helpers.js';

const get = (path, init = {}) => call(path, { ai: fakeAI(), cache: fakeCache(), ...init });

test('a wrong address answers 404 with a page that leads back to the front page', async () => {
  const res = await get('/no-such-page', { headers: { accept: 'text/html' } });
  expect(res.status).toBe(404);
  expect(res.headers.get('content-type')).toMatch(/text\/html/);
  const html = await res.text();
  expect(html).toMatch(/<title>Page not found · Flisk Translate</);
  expect(html).toMatch(/<a href="\/">/);
});

test('HEAD on a wrong address has the same status', async () => {
  const res = await get('/no-such-page', { method: 'HEAD', headers: { accept: 'text/html' } });
  expect(res.status).toBe(404);

});

test('a wrong API address does not get a web page', async () => {
  const res = await get('/api/no-such-thing', { headers: { accept: 'text/html' } });
  expect((res.headers.get('content-type') ?? '').includes('text/html')).toBe(false);
});

test('the front page has a share image of 1200x630', async () => {
  expect(await (await get('/')).text()).toContain('<meta property="og:image" content="https://translate.flisk.si/og.png">');
  const png = readFileSync(new URL('../public/og.png', import.meta.url));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});
