// Fakes for the tests: no test ever calls Workers AI or the real Cache API.
import { handle } from '../src/index.js';

// A fake AI binding that records every call and answers `reply` (a string, an object, or a function of the input).
export const fakeAI = (reply = 'LANG: sl\nDober dan') => {
  const calls = [];
  return {
    calls,
    run: async (model, input) => {
      calls.push({ model, input });
      const r = typeof reply === 'function' ? reply(input, calls.length) : reply;
      return typeof r === 'string' ? { response: r } : r;
    },
  };
};

// A fake Cache API: a Map from request URL to response.
export const fakeCache = () => {
  const store = new Map();
  return {
    store,
    match: async (req) => store.get(req.url)?.clone(),
    put: async (req, res) => {
      store.set(req.url, res);
    },
  };
};

// Calls handle() the way the Worker does, waits for the work it hands to waitUntil (the cache write), and returns the response.
export async function call(path, { ai = fakeAI(), cache = fakeCache(), env = {}, init, headers, deps = {} } = {}) {
  const pending = [];
  const res = await handle(new Request(`https://translate.flisk.si${path}`, { ...init, headers }), { AI: ai, ...env }, { cache, waitUntil: (p) => pending.push(p), ...deps });
  await Promise.all(pending);
  return res;
}

export const userMessage = (ai, n = 0) => ai.calls[n].input.messages.find((m) => m.role === 'user').content;
