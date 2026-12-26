import { describe, expect, test } from 'bun:test';
import { openSearchXml, SEARCH_LINK, OPENSEARCH_TYPE } from '../src/opensearch.js';
import { call, fakeAI } from './helpers.js';
import { ICON_SVG } from '../src/icon.js';

describe('OpenSearch descriptor', () => {
  test('/opensearch.xml is served as an OpenSearch description with the search template', async () => {
    const r = await call('/opensearch.xml');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe(OPENSEARCH_TYPE);
    const xml = await r.text();
    expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(xml).toContain('<OpenSearchDescription xmlns="http://a9.com/-/spec/opensearch/1.1/"');
    expect(xml).toContain('<ShortName>Flisk Translate</ShortName>');
    expect(xml).toContain('<Url type="text/html" method="get" template="https://translate.flisk.si/?q={searchTerms}"/>');
    expect(xml.trimEnd().endsWith('</OpenSearchDescription>')).toBe(true);
  });

  test('the icon is a 16x16 PNG, the size Chromium accepts for a search engine', async () => {
    const xml = await (await call('/opensearch.xml')).text();
    expect(xml).toContain('<Image width="16" height="16" type="image/png">https://translate.flisk.si/icon-16.png</Image>');
    const r = await call('/icon-16.png');
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('image/png');
    const bytes = new Uint8Array(await r.arrayBuffer());
    // PNG signature, then the IHDR chunk: width and height as 32-bit big-endian at bytes 16..23.
    expect(Array.from(bytes.slice(0, 8))).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
    expect(new TextDecoder().decode(bytes.slice(12, 16))).toBe('IHDR');
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(16)).toBe(16);
    expect(view.getUint32(20)).toBe(16);
  });

  test('the 512 icon is a 512x512 PNG, also served as /favicon.ico', async () => {
    for (const path of ['/icon-512.png', '/favicon.ico']) {
      const r = await call(path);
      expect(r.headers.get('content-type')).toBe('image/png');
      const view = new DataView(await r.arrayBuffer());
      expect(view.getUint32(16)).toBe(512);
      expect(view.getUint32(20)).toBe(512);
    }
    const svg = await (await call('/icon.svg')).text();
    expect(svg).toBe(ICON_SVG);
  });

  test('HEAD answers with the headers and no body', async () => {
    const r = await call('/opensearch.xml', { init: { method: 'HEAD' } });
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe(OPENSEARCH_TYPE);
    expect(await r.text()).toBe('');
  });

  test('the template follows PUBLIC_ORIGIN, so a local or staging copy advertises itself', () => {
    const xml = openSearchXml('http://localhost:8801/');
    expect(xml).toContain('template="http://localhost:8801/?q={searchTerms}"');
    expect(xml).toContain('<moz:SearchForm>http://localhost:8801/</moz:SearchForm>');
  });

  test('the template is a real search: filling it in reaches the result page for that text', async () => {
    const xml = await (await call('/opensearch.xml')).text();
    const template = xml.match(/template="([^"]+)"/)[1];
    const url = new URL(template.replace('{searchTerms}', encodeURIComponent('Dober dan, kako ste?')));
    const ai = fakeAI('LANG: sl\nGood day, how are you?');
    const r = await call(`${url.pathname}${url.search}`, { ai });
    expect(r.status).toBe(200);
    const html = await r.text();
    expect(html).toContain('Dober dan, kako ste?');
    expect(html).toContain('Good day, how are you?');
    expect(ai.calls).toHaveLength(1);
  });
});

describe('pages advertise the descriptor', () => {
  test('the home page links the OpenSearch descriptor with a relative href', async () => {
    const html = await (await call('/')).text();
    expect(html).toContain(SEARCH_LINK);
    expect(SEARCH_LINK).toContain('href="/opensearch.xml"');
  });

  test('a result page links it too', async () => {
    const html = await (await call('/?q=hello')).text();
    expect(html).toContain(SEARCH_LINK);
  });
});

describe('favicon for the browser search engine list', () => {
  test('the home page declares the 16x16 PNG icon, which Chrome shows next to the engine (it ignores data: icons)', async () => {
    const html = await (await call("/")).text();
    expect(html).toContain('<link rel="icon" type="image/png" sizes="16x16" href="/icon-16.png">');
    expect(html).toContain('<link rel="icon" href="/icon.svg" type="image/svg+xml">');
    expect(html).not.toContain('data:image/svg+xml');
  });
});
