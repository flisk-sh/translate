import { describe, expect, test } from 'bun:test';
import { LANGUAGES } from '../src/languages.js';
import { call, fakeAI, fakeCache } from './helpers.js';

const page = async (path, opts = {}) => {
  const res = await call(path, { ai: fakeAI(), cache: fakeCache(), ...opts });
  return { res, html: await res.text() };
};
// The header of the page: everything between <header class="top"> and its closing tag.
const header = (html) => /<header class="top">([\s\S]*?)<\/header>/.exec(html)?.[1] ?? '';
const pill = (html) => /<details class="lang-pick">[\s\S]*?<\/details>/.exec(header(html))?.[0] ?? '';
// Each row of the language menu (a link on the home page, a button on a result): href, code, lang, current, and the text shown.
const rows = (html) =>
  [...pill(html).matchAll(/<(?:a|button) ([^>]*)>([^<]*)<\/(?:a|button)>/g)].map((m) => {
    const attr = (name) => new RegExp(` ${name}="([^"]*)"`).exec(` ${m[1]}`)?.[1];
    return { href: attr('href')?.replaceAll('&amp;', '&'), code: attr('hreflang') ?? attr('value'), lang: attr('lang'), current: attr('aria-current') === 'true', text: m[2] };
  });
const label = (html) => /<span class="lang-label" lang="[a-z]{2}">([^<]*)<\/span>/.exec(pill(html))?.[1];

describe('language pill: the header on every page', () => {
  test('the home page has one header with the pill and nothing else in it', async () => {
    const { html } = await page('/?to=uk');
    expect(html.match(/<header class="top">/g)?.length).toBe(1);
    expect(header(html)).toContain('<summary class="lang-pill" aria-label="Language">');
    expect(header(html)).not.toContain('<form');
  });

  test('the result page has the logo and the pill in the header, and the form after it, not inside it', async () => {
    const { html } = await page('/?q=hello&to=de');
    expect(header(html)).toContain('class="logo"');
    expect(pill(html)).toContain('class="lang-pill"');
    expect(header(html).indexOf('class="logo"')).toBeLessThan(header(html).indexOf('class="lang-pick"'));
    expect(header(html)).not.toContain('<form');
    expect(header(html)).not.toContain('<select');
    expect(html.indexOf('<form class="tr"')).toBeGreaterThan(html.indexOf('</header>'));
  });

  test('the pill comes before the translate button in reading order on the result page', async () => {
    const { html } = await page('/?q=hello&to=de');
    expect(html.indexOf('class="lang-pick"')).toBeLessThan(html.indexOf('class="go"'));
  });

  test('the pill is a real details/summary with an aria-label, and the old switcher is gone', async () => {
    const { html } = await page('/?q=hello&to=de');
    expect(pill(html)).toMatch(/<details class="lang-pick"><summary class="lang-pill" aria-label="Language">/);
    expect(html).not.toContain('aw-nav-lang');
    expect(html).not.toContain('data-lang-switch');
  });
});

describe('language pill: rows are exactly this site\'s languages', () => {
  test('one row per language we serve, English first, in the order of the list, with its own name', async () => {
    for (const path of ['/', '/?q=hello&to=uk']) {
      const { html } = await page(path);
      const r = rows(html);
      expect(r.length).toBe(LANGUAGES.length);
      expect(r.map((x) => x.code)).toEqual(LANGUAGES.map((l) => l.code));
      expect(r.map((x) => x.text)).toEqual(LANGUAGES.map((l) => l.native));
      expect(r[0].code).toBe('en');
      for (const x of r) expect(x.lang).toBe(x.code);
    }
  });

  test('a row links to the home page in that language on the home page', async () => {
    const r = rows((await page('/?to=uk')).html);
    for (const x of r) expect(x.href).toBe(`/?to=${x.code}`);
  });

  test('on a result a row is a button that sends the same text into that language, keeping the source', async () => {
    const { html } = await page('/?q=hello%20world&from=en&to=de');
    expect(rows(html).every((x) => x.href === undefined)).toBe(true);
    expect(pill(html).match(/form="translation-target" name="to"/g)).toHaveLength(LANGUAGES.length);
    expect(html).toContain('<form id="translation-target" action="/" method="get" hidden><input type="hidden" name="q" value="hello world"><input type="hidden" name="from" value="en"></form>');
    expect((await page('/?q=hello&to=de')).html).toContain('hidden><input type="hidden" name="q" value="hello"></form>');
  });

  test('a long result shares one form instead of repeating the query for every language', async () => {
    const text = '日本語の例文です。'.repeat(143) + '終わり';
    const q = encodeURIComponent(text);
    const { html } = await page(`/?q=${q}&from=ja&to=en`);
    expect(new TextEncoder().encode(pill(html)).byteLength).toBeLessThan(12_000);
    expect(pill(html)).not.toContain(q);
    expect(pill(html).match(/form="translation-target"/g)).toHaveLength(LANGUAGES.length);
    expect(pill(html)).toContain('<button type="submit" form="translation-target" name="to" value="fr" lang="fr">');
    expect(html).toContain('<form id="translation-target" action="/" method="get" hidden>');
    expect(html).toContain(`<input type="hidden" name="q" value="${text}">`);
    expect(html).toContain('<input type="hidden" name="from" value="ja">');
  });

  test('the current language is marked with aria-current and only that one', async () => {
    for (const [path, code] of [['/?to=uk', 'uk'], ['/?q=hello&to=ja', 'ja'], ['/?to=en', 'en']]) {
      const cur = rows((await page(path)).html).filter((x) => x.current);
      expect(cur.map((x) => x.code)).toEqual([code]);
    }
  });
});

describe('language pill: the label on the pill', () => {
  test('the short code in capitals, or the native name for zh, ja and ko', async () => {
    expect(label((await page('/?to=de')).html)).toBe('DE');
    expect(label((await page('/?to=fr')).html)).toBe('FR');
    expect(label((await page('/?to=en')).html)).toBe('EN');
    expect(label((await page('/?to=zh')).html)).toBe('中文');
    expect(label((await page('/?to=ja')).html)).toBe('日本語');
    expect(label((await page('/?to=ko')).html)).toBe('한국어');
  });
});

describe('language pill: never redirects by browser language', () => {
  test('a browser language gives the default target on the page, not a redirect', async () => {
    const { res, html } = await page('/', { headers: { 'accept-language': 'de-DE,de;q=0.9' } });
    expect(res.status).toBe(200);
    expect(res.headers.get('location')).toBeNull();
    expect(label(html)).toBe('DE');
    expect(html).not.toContain('navigator.language');
    expect(html).not.toContain('location.replace');
    expect(html).not.toContain('location.href =');
  });

  test('the pill script only handles Escape and outside clicks', async () => {
    const { html } = await page('/');
    expect(html).not.toContain('navigator.language');
    expect(html).toContain("e.key==='Escape'");
  });

  test('Escape closes the menu and returns focus to the summary; a click outside closes it', async () => {
    const { html } = await page('/');
    const script = /<script>\(\(\)=>\{document\.querySelectorAll\('\.lang-pick'\)[\s\S]*?<\/script>/.exec(html)?.[0] ?? '';
    expect(script).toContain("e.key==='Escape'&&d.open");
    expect(script).toContain('d.open=false');
    expect(script).toContain('s.focus()');
    expect(script).toContain('!d.contains(e.target)');
  });

  test('the summary is the focusable, named control of the pill', async () => {
    const { html } = await page('/?q=hello&to=de');
    expect(pill(html)).toContain('<summary class="lang-pill" aria-label="Language">');
    expect(pill(html)).not.toContain('tabindex');
  });
});

describe('language pill: the header stays on one line at every width', () => {
  const css = async () => {
    const html = await (await page('/')).html;
    return /<style>([\s\S]*?)<\/style>/.exec(html)?.[1] ?? '';
  };

  test('the logo and pill row never wraps, and the pill never shrinks or wraps its label', async () => {
    const c = await css();
    expect(c).toMatch(/header\.top \.bar\{display:flex;flex-wrap:nowrap;/);
    expect(c).toMatch(/\.lang-pick\{position:relative;flex:none;/);
    expect(c).toMatch(/\.lang-pill\{[^}]*white-space:nowrap/);
  });

  test('the header holds no form and no order rules, so the pill cannot drop below the form', async () => {
    const c = await css();
    expect(c).not.toMatch(/(^|[;{}])order:\s*\d/);
    expect(c).not.toContain('header.top form');
  });

  test('on phones the logo shrinks instead of pushing the pill off the bar', async () => {
    const c = await css();
    expect(c).toMatch(/@media \(max-width:420px\)\{header\.top \.bar>\.logo\{font-size:18px\}/);
    expect(c).toMatch(/header\.top \.bar>\.logo\{[^}]*min-width:0/);
  });
});
