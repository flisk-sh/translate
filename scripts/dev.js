// Local run without wrangler (wrangler dev cannot forward requests under Bun): bun scripts/dev.js
// Workers AI only exists on Cloudflare, so locally the translation is written by a stand-in that returns a
// deterministic fake (marked "local stand-in"). It shows the pages; the real model runs once deployed.
import { handle } from '../src/index.js';
const port = Number(process.env.PORT || 8801);

const standIn = {
  run: async (model, { messages }) => {
    const user = messages.at(-1).content;
    const to = /^Target language: .* \((\w+)\)$/m.exec(user)?.[1] || 'en';
    const text = /<text>\n([\s\S]*)\n<\/text>/.exec(user)?.[1] || '';
    return { response: `LANG: en\n(local stand-in, not ${model}, into ${to}) ${text.split('').reverse().join('')}` };
  },
};

const env = { PUBLIC_ORIGIN: `http://localhost:${port}`, AI: standIn };
Bun.serve({ port, fetch: (req) => handle(req, env, { cache: null }) });
console.log(`translate on http://localhost:${port} (translation: local stand-in)`);
