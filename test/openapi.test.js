// public/openapi.json says what the API answers.
import { expect, test } from 'bun:test';
import { doc, expectDescribed, undescribed } from './described.js';
import { call } from './helpers.js';

const failing = (message) => ({ calls: [], run: async () => { throw new Error(message); } });

test('every address is described', () => expect(undescribed(['src/index.js'], [])).toEqual([]));

test('the answers fit their descriptions', async () => {
  await expectDescribed(await call('/api/languages'), '/api/languages', 200);
  await expectDescribed(await call('/api/translate?q=Dober%20dan&to=en'), '/api/translate', 200);
  await expectDescribed(await call(`/api/translate?to=en&q=${'a'.repeat(9000)}`), '/api/translate', 200);
  await expectDescribed(await call('/api/translate?to=en'), '/api/translate', 400);
  await expectDescribed(await call('/api/translate?q=x&to=xx'), '/api/translate', 400);
  const usedUp = await call('/api/translate?q=x&to=en', { ai: failing('4006: you have used up your daily free allocation of 10,000 neurons') });
  expect(Number(usedUp.headers.get('retry-after'))).toBeGreaterThan(0);
  await expectDescribed(usedUp, '/api/translate', 429);
  await expectDescribed(await call('/api/translate?q=x&to=en', { ai: failing('boom') }), '/api/translate', 502);
  expect(Object.keys(doc.paths['/api/translate'].get.responses)).toEqual(['200', '400', '429', '502', '503', '504']);
});
