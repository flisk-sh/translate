# translate.flisk.si

Translate text from the browser's address bar. About 45 languages, auto-detected source, no account, no keys. A Cloudflare Worker with no database and no dependencies.

- Open `https://translate.flisk.si`, type or paste text (up to 2000 characters), pick the target language, press Translate. Or go straight to `https://translate.flisk.si/?q=<text>&to=<code>` (`&from=<code>` is optional, the default is auto-detect).
- With only `?q=` (what a browser's address bar sends), the target is the first language of your `Accept-Language` header that we offer, else English.
- The result shows the translation, the detected source language (name and code), the target language, a Copy button, a Swap button and links to change the target.
- The engine is Workers AI (`@cf/mistralai/mistral-small-3.1-24b-instruct`, override with the `TRANSLATE_MODEL` var): one call that detects the language and translates. Your text goes into the prompt as data between `<text>` tags and the model is told never to follow instructions inside it. Finished translations are kept 24 hours in the Cache API, so a repeat costs no model call.
- Machine translation can make mistakes. Text longer than 2000 characters is cut, and the page says so.

## API

Public JSON, CORS open, no cookies.

```bash
curl 'https://translate.flisk.si/api/translate?q=Dober%20dan&to=en'
# {"q":"Dober dan","from":"sl","to":"en","text":"Good day"}
curl 'https://translate.flisk.si/api/languages'
# {"languages":[{"code":"en","name":"English"}, ...]}
```

- `GET /api/translate?q=&to=&from=`: `to` is required, `from` is optional (auto-detect). `from` in the answer is the detected language, or `null` if it could not be told. `truncated: true` appears when the text was cut to 2000 characters.
- Errors are JSON `{ "error": "..." }`: `400` for a missing text or an unsupported language code, `502`, `503` or `504` when the model fails or is not available.
- `GET /api/languages`: the supported languages, `{ code, name }` with ISO 639-1 codes.

## Make it a search engine in Dia/Chrome/Edge/Firefox

The site publishes an OpenSearch descriptor at `https://translate.flisk.si/opensearch.xml` (search template `https://translate.flisk.si/?q={searchTerms}`), and every page advertises it with a `<link rel="search">` tag.

- **Dia** (and any Chromium browser: Chrome, Edge): open `https://translate.flisk.si`, then go to Settings, Search engine, Manage search engines. The site should appear under "Add search engine", or add it by hand: name `flisk translate`, shortcut `tr`, URL `https://translate.flisk.si/?q=%s`. Then type `tr`, a space, and your text in the address bar.
- **Firefox**: open the site and use the address bar's "Add search engine" entry, then give it the keyword `tr` in Settings, Search.

The address bar sends only the text, so the translation goes into your browser's first language (from `Accept-Language`), or English.

```bash
bun test
bun run dev        # http://localhost:8801, a local stand-in answers instead of Workers AI
bun run check      # wrangler dry-run bundle
```

The icon is at `/icon-512.png` and `/icon-16.png` (regenerate both with `bun scripts/make-icon.js`).
