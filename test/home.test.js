import { describe, expect, test } from 'bun:test';
import { LANGUAGES, POPULAR } from '../src/languages.js';
import { PHRASES, phraseUrl } from '../src/phrases.js';
import { esc } from '../src/page.js';
import { call, fakeAI, fakeCache } from './helpers.js';

const home = async (path = '/', opts) => {
  const ai = fakeAI();
  const cache = fakeCache();
  const res = await call(path, { ai, cache, ...opts });
  return { res, html: await res.text(), ai, cache };
};
const gridLinks = (html) => [...html.matchAll(/<a class="lg" href="([^"]*)" data-lang="([a-z]{2})"( aria-current="true")?>/g)].map((m) => ({ href: m[1], code: m[2], current: !!m[3] }));
const phraseLinks = (html) => [...html.matchAll(/<a class="ph" data-q="([^"]*)"(?: href="([^"]*)")?>/g)].map((m) => ({ q: m[1], href: m[2] }));
const unescapeHref = (s) => s.replace(/&amp;/g, '&');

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

  test('every phrase is a link that carries the phrase, URL-encoded, and the current target', async () => {
    const { html, ai } = await home('/?to=uk');
    const links = phraseLinks(html);
    const all = PHRASES.flatMap((c) => c.items);
    expect(links.length).toBe(all.length);
    for (const [i, l] of links.entries()) {
      const href = unescapeHref(l.href);
      expect(href).toBe(`/?q=${encodeURIComponent(all[i])}&to=uk`);
      expect(new URL(href, 'https://translate.flisk.si').searchParams.get('q')).toBe(all[i]);
    }
    expect(html).toContain('href="/?q=Where%20is%20the%20toilet%3F&amp;to=uk"');
    expect(ai.calls.length).toBe(0);
  });

  test('the target follows ?to= and Accept-Language', async () => {
    const de = await home('/', { headers: { 'accept-language': 'de-AT,de;q=0.9' } });
    for (const l of phraseLinks(de.html)) expect(l.href.endsWith('&amp;to=de')).toBe(true);
    const fr = await home('/?to=fr');
    for (const l of phraseLinks(fr.html)) expect(l.href.endsWith('&amp;to=fr')).toBe(true);
  });

  test('into English the phrases are not links (nothing to translate) and a hint is shown', async () => {
    const { html } = await home('/?to=en');
    expect(phraseLinks(html).length).toBe(PHRASES.flatMap((c) => c.items).length);
    expect(phraseLinks(html).every((l) => l.href === undefined)).toBe(true);
    expect(html).toContain('data-phrases data-to="en"');
    expect(html).toContain('class="enhint"');
  });

  test('clicking a phrase link translates it: one model call, then the cache answers', async () => {
    const ai = fakeAI('LANG: en\nДе туалет?');
    const cache = fakeCache();
    const { html } = await home('/?to=uk');
    const href = unescapeHref(phraseLinks(html).find((l) => l.q === 'Where is the toilet?').href);
    const r1 = await call(href, { ai, cache });
    expect(r1.status).toBe(200);
    expect(await r1.text()).toContain('Де туалет?');
    await call(href, { ai, cache });
    expect(ai.calls.length).toBe(1);
  });

  test('phraseUrl encodes the characters that matter in a URL', () => {
    expect(phraseUrl('A & B? #1, 100%', 'de')).toBe('/?q=A%20%26%20B%3F%20%231%2C%20100%25&to=de');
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
    const external = [...html.matchAll(/(?:src|href)="(https?:\/\/[^"]+)"/g)].map((m) => new URL(m[1]).origin);
    expect(new Set(external)).toEqual(new Set(['https://fonts.gstatic.com', 'https://fonts.googleapis.com', 'https://flisk.sh', 'https://flisk.si']));
  });

  test('the page stays light', async () => {
    const { html } = await home('/');
    expect(html.length).toBeLessThan(60_000);
  });
});
