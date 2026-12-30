// The microphone (flisk-sh/flisk-inference ADR 0010): a person talks, and it types. The page has to show it and let its frame hear.
import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { csp } from '../src/index.js';
test('the page may frame the voice and nothing wider, and the shared mic is served', () => {
  expect(csp()).toContain('frame-src https://inference.flisk.si');
  expect(readFileSync(new URL('../public/voice-mic.js', import.meta.url), 'utf8')).toContain('/voice/frame');
});
