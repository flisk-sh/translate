import { describe, expect, test } from 'bun:test';
import { LANGUAGES, POPULAR } from '../src/languages.js';
import { PHRASES } from '../src/phrases.js';
import { esc } from '../src/page.js';
import { call, fakeAI, fakeCache } from './helpers.js';

const home = async (path = '/', opts) => {
  const ai = fakeAI();
  const cache = fakeCache();
  const res = await call(path, { ai, cache, ...opts });
  return { res, html: await res.text(), ai, cache };
};
const gridLinks = (html) => [...html.matchAll(/<a class="lg" href="([^"]*)" data-lang="([a-z]{2})"( aria-current="true")?>/g)].map((m) => ({ href: m[1], code: m[2], current: !!m[3] }));
const phraseButtons = (html) => [...html.matchAll(/<button class="ph" type="submit" name="q" value="([^"]*)"( disabled)?>/g)].map((m) => ({ q: m[1], disabled: !!m[2] }));
const phraseTarget = (html) => /<form class="pb"[^>]*><input type="hidden" name="to" value="([a-z]{2})">/.exec(html)?.[1];

describe('home: language grid', () => {
  test('every language is listed once, with its native and English name, as a plain /?to= link', async () => {
    const { res, html, ai } = await home('/');
    expect(res.status).toBe(200);
    const links = gridLinks(html);
    expect(links.length).toBe(LANGUAGES.length);
    expect(new Set(links.map((l) => l.code)).size).toBe(LANGUAGES.length);
    for (const l of links) expect(l.href).toBe(`/?to=${l.code}`);
    expect(ai.calls.length).toBe(0);
    for (const [code, native, name] of [['uk', 'Українська', 'Ukrainian'], ['hr', 'Hrvatski', 'Croatian'], ['ja', '日本語', 'Japanese'], ['ar', 'العربية', 'Arabic']]) {
      expect(html).toContain(`<span class="n" lang="${code}" dir="auto">${native}</span><span class="e">${name}</span>`);
    }
  });

  test('every language has a native name, popular ones come first, the rest A to Z by English name', async () => {
    for (const l of LANGUAGES) expect(l.native.length).toBeGreaterThan(1);
    const { html } = await home('/');
    const order = gridLinks(html).map((l) => l.code);
    expect(order.slice(0, POPULAR.length)).toEqual(POPULAR);
    const rest = order.slice(POPULAR.length).map((c) => LANGUAGES.find((l) => l.code === c).name);
    expect(rest).toEqual([...rest].sort((a, b) => a.localeCompare(b)));
  });

  test('the target is highlighted: ?to= wins, else Accept-Language, else English', async () => {
    const current = (html) => gridLinks(html).filter((l) => l.current).map((l) => l.code);
    expect(current((await home('/?to=uk')).html)).toEqual(['uk']);
    expect(current((await home('/?to=DE')).html)).toEqual(['de']);
    expect(current((await home('/', { headers: { 'accept-language': 'sl-SI,sl;q=0.9' } })).html)).toEqual(['sl']);
    expect(current((await home('/?to=fr', { headers: { 'accept-language': 'sl' } })).html)).toEqual(['fr']);
    expect(current((await home('/', { headers: { 'accept-language': 'xx' } })).html)).toEqual(['en']);
    expect((await home('/?to=uk')).html).toContain('<option value="uk" selected>');
  });

  test('without q the home is a 200 page, still with the OpenSearch link, the box and the bar', async () => {
    const { res, html } = await home('/?to=uk');
    expect(res.status).toBe(200);
    expect(html).toContain('<link rel="search" type="application/opensearchdescription+xml" title="Flisk Translate" href="/opensearch.xml">');
    expect(html).toContain('<textarea name="q"');
    expect(html).toContain('https://flisk.si/assets/bar.js');
  });

  test('evil to values are rejected with a 400, not echoed, and the page falls back to one safe highlight', async () => {
    for (const bad of ['<script>alert(1)</script>', '"><img src=x onerror=alert(1)>', 'xx', '../etc/passwd', 'en;q=1', "uk' onclick='x"]) {
      const { res, html, ai } = await home(`/?to=${encodeURIComponent(bad)}`);
      expect(res.status).toBe(400);
      expect(html).not.toContain('<script>alert');
      expect(html).not.toContain('<img src=x');
      expect(html).not.toContain("onclick='x");
      expect(gridLinks(html).filter((l) => l.current).length).toBe(1);
      expect(ai.calls.length).toBe(0);
    }
  });
});

describe('home: phrasebook', () => {
  test('the phrase list has 8 categories of 5 or 6 phrases, each phrase short and unique', () => {
    expect(PHRASES.map((c) => c.title)).toEqual(['Greetings', 'Travel', 'Food and drink', 'Getting around', 'Emergencies', 'Shopping', 'Numbers', 'Small talk']);
    for (const c of PHRASES) {
      expect(c.items.length).toBeGreaterThanOrEqual(5);
      expect(c.items.length).toBeLessThanOrEqual(6);
    }
    const all = PHRASES.flatMap((c) => c.items);
    expect(new Set(all).size).toBe(all.length);
    for (const p of all) expect(p.length).toBeLessThan(80);
  });

  test('every phrase is a button in one form that carries the current target', async () => {
    const { html, ai } = await home('/?to=uk');
    expect(phraseButtons(html)).toEqual(PHRASES.flatMap((c) => c.items).map((q) => ({ q, disabled: false })));
    expect(phraseTarget(html)).toBe('uk');
    expect(ai.calls.length).toBe(0);
  });

  test('the target follows ?to= and Accept-Language', async () => {
    expect(phraseTarget((await home('/', { headers: { 'accept-language': 'de-AT,de;q=0.9' } })).html)).toBe('de');
    expect(phraseTarget((await home('/?to=fr')).html)).toBe('fr');
  });

  test('into English the phrases are disabled (nothing to translate) and a hint is shown', async () => {
    const { html } = await home('/?to=en');
    expect(phraseButtons(html).length).toBe(PHRASES.flatMap((c) => c.items).length);
    expect(phraseButtons(html).every((b) => b.disabled)).toBe(true);
    expect(html).toContain('data-phrases data-to="en"');
    expect(html).toContain('class="enhint"');
  });

  test('sending a phrase translates it: one model call, then the cache answers', async () => {
    const ai = fakeAI('LANG: en\nДе туалет?');
    const cache = fakeCache();
    const { html } = await home('/?to=uk');
    const q = phraseButtons(html).find((b) => b.q === 'Where is the toilet?').q;
    const sent = `/?${new URLSearchParams({ to: phraseTarget(html), q })}`; // what the browser sends for the form
    const r1 = await call(sent, { ai, cache });
    expect(r1.status).toBe(200);
    expect(await r1.text()).toContain('Де туалет?');
    await call(sent, { ai, cache });
    expect(ai.calls.length).toBe(1);
  });
});

// A crawler follows links. On 2026-12-22 one walked phrases times languages from about 900 addresses, each a model call.
describe('no link translates', () => {
  test('neither the home page nor a result (short, long or failed) links to ?q=', async () => {
    const failing = { run: async () => { throw new Error('down'); } };
    const pages = [await home('/?to=uk'), await home('/?q=hello&to=de'), await home(`/?q=${'a'.repeat(1900)}&to=de`)];
    const failed = await (await call('/?q=hello&to=de', { ai: failing, cache: fakeCache() })).text();
    expect(failed).toContain('Try again</button>');
    for (const html of [...pages.map((p) => p.html), failed]) expect(html).not.toMatch(/<a [^>]*href="[^"]*[?;&]q=/);
  });
});

describe('home: how to use it', () => {
  test('three cards: address bar, API, what happens to the text, with the real values', async () => {
    const { html } = await home('/');
    expect(html).toContain('<h3>Translate from the address bar</h3>');
    expect(html).toContain('<code>Flisk Translate</code>');
    expect(html).toContain('<code>tr</code>');
    expect(html).toContain('<code>https://translate.flisk.si/?q=%s</code>');
    expect(html).toContain('<h3>Use the API</h3>');
    expect(html).toContain("curl 'https://translate.flisk.si/api/translate?q=Dober%20dan&amp;to=en'");
    expect(html).toContain('<h3>What happens to your text</h3>');
    expect(html).toContain('Workers AI');
    expect(html).toContain('24 hours');
    expect(html).toContain('hash');
  });

  test('the examples use the origin of the deployment (PUBLIC_ORIGIN), escaped', async () => {
    const { html } = await home('/', { env: { PUBLIC_ORIGIN: 'http://localhost:8801' } });
    expect(html).toContain('<code>http://localhost:8801/?q=%s</code>');
    const evil = await home('/', { env: { PUBLIC_ORIGIN: 'https://x"><script>alert(1)</script>' } });
    expect(evil.html).not.toContain('<script>alert(1)');
  });
});

describe('home: output, headers and cost', () => {
  test('the home makes no model call and no cache write, with or without a to', async () => {
    for (const path of ['/', '/?to=uk', '/?to=nope']) {
      const { ai, cache } = await home(path);
      expect(ai.calls.length).toBe(0);
      expect(cache.store.size).toBe(0);
    }
  });

  test('language and phrase data survive esc() unchanged, and esc() escapes markup', () => {
    expect(esc('<b>"x" & \'y\'</b>')).toBe('&lt;b&gt;&quot;x&quot; &amp; &#39;y&#39;&lt;/b&gt;');
    for (const l of LANGUAGES) for (const f of [l.code, l.name, l.native]) expect(esc(f)).toBe(f);
  });

  test('the home keeps its CSP, no cookies, short cache and Vary: Accept-Language, and loads nothing new', async () => {
    const { res, html } = await home('/');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(res.headers.get('vary')).toBe('Accept-Language');
    expect(res.headers.get('cache-control')).toBe('public, max-age=300');
    expect(res.headers.get('content-security-policy')).toContain("default-src 'none'");
    expect(html).not.toMatch(/<img\b/);
    // A canonical link names the page for search engines and loads nothing.
    expect(html).toContain('<link rel="canonical" href="https://translate.flisk.si/">');
    const external = [...html.replace(/<link rel="canonical"[^>]*>/, '').matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => new URL(m[1]).origin);
    expect(new Set(external)).toEqual(new Set(['https://flisk.sh', 'https://flisk.si']));
    expect(html).toContain('https://flisk.si/assets/fonts/flisk-sans.css?v=1');
    expect(html).toContain("'Flisk Sans'");
    expect(html).not.toMatch(/fonts\.googleapis\.com|fonts\.gstatic\.com|unpkg\.com/);
    expect(res.headers.get('content-security-policy')).toContain("style-src 'self' 'unsafe-inline' https://flisk.si");
    expect(res.headers.get('content-security-policy')).toContain('font-src https://raw.githubusercontent.com https://flisk.si');
  });

  test('the page stays light', async () => {
    const { html } = await home('/');
    expect(html.length).toBeLessThan(60_000);
  });
});
