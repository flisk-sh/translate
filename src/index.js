// translate.flisk.si: translate text, right from the browser's address bar.
//   GET /                   home (language grid, phrasebook, how-to; ?to=<code> picks the target), or the translation with ?q=<text>&to=<code> (&from=<code>, default auto-detect)
//   GET /api/translate      { q, from, to, text }   ?q=&to=&from=  (public JSON, CORS open)
//   GET /api/languages      { languages: [{ code, name }] }
//   GET /icon-512.png       the product icon (also /icon.svg and /favicon.ico)
//   GET /icon-16.png        the same icon at 16x16: what Dia, Chrome and Edge show for the search engine
//   GET /opensearch.xml     the OpenSearch descriptor: a browser can add the site as a search engine
// A browser's address bar sends only ?q=, so `to` defaults to the first language of Accept-Language we offer, else English.
// No keys: Workers AI translates, finished translations are cached in the Cache API for 24 hours. The one thing kept is
// how much of its share of the free AI the site used today (share.js).
import { notFoundPage } from './not-found.js';
import { isLang, fromAcceptLanguage } from './languages.js';
import { translate, cleanText, languageList } from './translate.js';
import { AiShare } from './share.js';
import { homePage, resultPage } from './page.js';
import { ICON_SVG, FAVICON_ICO_BASE64 } from './icon.js';
import { ICON_512_PNG_BASE64 } from './icon-512.js';
import { openSearchXml, OPENSEARCH_TYPE } from './opensearch.js';

export { AiShare };

const selfOrigin = (env) => String(env.PUBLIC_ORIGIN || 'https://translate.flisk.si').replace(/\/+$/, '');

export const csp = () =>
  [
    "default-src 'none'",
    "style-src 'self' 'unsafe-inline' https://flisk.si",
    'font-src https://raw.githubusercontent.com https://flisk.si',
    "script-src 'unsafe-inline' https://flisk.si https://flisk.sh 'self'",
    "img-src 'self' data: https://flisk.si",
    "connect-src 'self' https://analytics.flisk.si https://flisk.sh",
    // The microphone listens in a frame of Flisk Inference; no other page may be framed.
    'frame-src https://inference.flisk.si',
    "form-action 'self'",
    "frame-ancestors https://analytics.flisk.si",
    "base-uri 'none'",
  ].join('; ');

const BASE_HEADERS = { 'x-content-type-options': 'nosniff', 'referrer-policy': 'strict-origin-when-cross-origin' };

export const html = (body, { status = 200, cacheSeconds = 0, vary = '', retryAfter = 0 } = {}) =>
  new Response(body, {
    status,
    headers: { ...BASE_HEADERS, 'content-type': 'text/html; charset=utf-8', 'content-security-policy': csp(), 'cache-control': cacheSeconds ? `public, max-age=${cacheSeconds}` : 'no-store', ...(vary ? { vary } : {}), ...(retryAfter ? { 'retry-after': String(retryAfter) } : {}) },
  });

// Public data and no cookies, so any page may read it.
export const json = (data, status = 200, retryAfter = 0) =>
  new Response(JSON.stringify(data), { status, headers: { ...BASE_HEADERS, 'content-type': 'application/json; charset=utf-8', 'access-control-allow-origin': '*', 'cache-control': status === 200 ? 'public, max-age=300' : 'no-store', ...(retryAfter ? { 'retry-after': String(retryAfter) } : {}) } });

const decode = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
// The 16x16 PNG inside the delivered .ico (its entries are PNG data): Chromium takes only 16x16 for a search engine.
const icon16 = () => {
  const ico = decode(FAVICON_ICO_BASE64), view = new DataView(ico.buffer);
  for (let i = 0; i < view.getUint16(4, true); i++) {
    const at = 6 + i * 16;
    if (ico[at] === 16) return ico.slice(view.getUint32(at + 12, true), view.getUint32(at + 12, true) + view.getUint32(at + 8, true));
  }
  throw new Error('the icon has no 16x16 image');
};
const png = (bytes, head) => new Response(head ? null : bytes, { headers: { ...BASE_HEADERS, 'content-type': 'image/png', 'cache-control': 'public, max-age=86400' } });

// Reads ?to= and ?from=. Only codes from the list pass: anything else is an error, never a guess.
// `defaultTo` is used when `to` is absent or empty (a browser's address bar sends only q).
export function readLanguages(url, defaultTo = '') {
  const to = (url.searchParams.get('to') ?? '').trim().toLowerCase();
  const from = (url.searchParams.get('from') ?? '').trim().toLowerCase();
  if (to && !isLang(to)) return { error: `"${to.slice(0, 20)}" is not a language we translate into. See /api/languages.` };
  if (from && from !== 'auto' && !isLang(from)) return { error: `"${from.slice(0, 20)}" is not a language we translate from. See /api/languages.` };
  return { to: to || defaultTo, from: from === 'auto' ? '' : from };
}

// HEAD gets the headers of the GET answer and no body (and `route` skips the model call for it).
export async function handle(request, env = {}, deps = {}) {
  const res = await route(request, env, deps);
  return request.method === 'HEAD' && res.body ? new Response(null, { status: res.status, headers: res.headers }) : res;
}

async function route(request, env, deps) {
  deps = { cache: globalThis.caches?.default, ...deps };
  const url = new URL(request.url);
  const self = selfOrigin(env);
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('Method not allowed', { status: 405, headers: { allow: 'GET, HEAD' } });
  const head = request.method === 'HEAD';
  switch (url.pathname) {
    case '/': {
      const preferred = fromAcceptLanguage(request.headers.get('accept-language')) || 'en';
      const langs = readLanguages(url, preferred);
      const { text, truncated } = cleanText(url.searchParams.get('q'));
      if (langs.error) return html(homePage({ to: preferred, error: langs.error, origin: self }), { status: 400 });
      if (!text) return html(homePage({ to: langs.to, origin: self }), { cacheSeconds: 300, vary: 'Accept-Language' });
      // A HEAD request asks for headers only: it must not spend a model call.
      if (head) return html('');
      const r = await translate({ text, from: langs.from, to: langs.to }, env, deps);
      if (!r.ok) return html(resultPage({ text, from: langs.from, to: langs.to, error: r.error, canRetry: !r.retryAfter }), { status: r.status, retryAfter: r.retryAfter });
      return html(resultPage({ text, from: langs.from, to: langs.to, translation: r.text, detected: r.from, truncated }));
    }
    case '/api/translate': {
      const langs = readLanguages(url);
      if (langs.error) return json({ error: langs.error }, 400);
      if (!langs.to) return json({ error: 'add ?to= with a language code, see /api/languages' }, 400);
      const { text, truncated } = cleanText(url.searchParams.get('q'));
      if (!text) return json({ error: 'add ?q= with the text to translate' }, 400);
      if (head) return new Response(null, { headers: json({}).headers });
      const r = await translate({ text, from: langs.from, to: langs.to }, env, deps);
      if (!r.ok) return json({ error: r.error }, r.status, r.retryAfter);
      return json({ q: text, from: r.from || null, to: langs.to, text: r.text, ...(truncated ? { truncated: true } : {}) });
    }
    case '/api/languages':
      return json({ languages: languageList() });
    case '/icon-512.png':
    case '/favicon.ico': // the PNG: browsers read PNG data at this path
      return png(decode(ICON_512_PNG_BASE64), head);
    case '/icon-16.png': // the search engine's icon in Dia, Chrome and Edge (they take only 16x16)
      return png(icon16(), head);
    case '/opensearch.xml': // browsers read it to add translate.flisk.si as a search engine (Dia, Chrome, Edge, Firefox)
      return new Response(head ? null : openSearchXml(self), { headers: { ...BASE_HEADERS, 'content-type': OPENSEARCH_TYPE, 'cache-control': 'public, max-age=86400' } });
    case '/icon.svg':
      return new Response(head ? null : ICON_SVG, { headers: { ...BASE_HEADERS, 'content-type': 'image/svg+xml', 'cache-control': 'public, max-age=86400' } });
    case '/robots.txt':
      return new Response('User-agent: *\nAllow: /$\nDisallow: /?\nDisallow: /api/\nSitemap: https://translate.flisk.si/sitemap.xml\n', { headers: { 'content-type': 'text/plain' } });
    default:
      if (!url.pathname.startsWith('/api/')) return notFoundPage(request.method);
      return new Response('Not found', { status: 404, headers: { ...BASE_HEADERS, 'content-type': 'text/plain' } });
  }
}

export default { fetch: (request, env, ctx) => handle(request, env, { waitUntil: (p) => ctx?.waitUntil?.(p) }) };
