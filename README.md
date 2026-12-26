# translate.flisk.si

Translate text from the browser's address bar. About 45 languages, auto-detected source, no account, no keys. A Cloudflare Worker with no dependencies.

- Open `https://translate.flisk.si`, type or paste text (up to 2000 characters), pick the target language, press Translate. Or go straight to `https://translate.flisk.si/?q=<text>&to=<code>` (`&from=<code>` is optional, the default is auto-detect).
- With only `?q=` (what a browser's address bar sends), the target is the first language of your `Accept-Language` header that we offer, else English.
- The home page (no `?q=`) is more than the box: a grid of all the languages with their native names (a plain link `/?to=<code>` picks the target, and the page works without JavaScript), a phrasebook of everyday English phrases (each one links to `/?q=<phrase>&to=<target>`, so one click translates it), and a short how-to card (search engine, API, what happens to your text). Rendering the home never calls the model; a phrase costs one model call per language, then it is cached 24 hours. To add or change phrases edit `src/phrases.js` (categories of short English phrases); native names are in `src/languages.js`.
- The result shows the translation, the detected source language (name and code), the target language, a Copy button, a Swap button and links to change the target.
- The engine is Workers AI (`@cf/mistralai/mistral-small-3.1-24b-instruct`, override with the `TRANSLATE_MODEL` var): one call that detects the language and translates. A text in Cyrillic goes into Slovenian, Croatian, Bosnian or Polish through English, in two calls, because the model often only changed the letters when it translated directly. Your text goes into the prompt as data between `<text>` tags and the model is told never to follow instructions inside it. Finished translations are kept 24 hours in the Cache API, so a repeat costs no model call.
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
- Errors are JSON `{ "error": "..." }`: `400` for a missing text or an unsupported language code, `429` with a `Retry-After` header when today's free translations are used up (they start again at 00:00 UTC), `502`, `503` or `504` when the model fails or is not available.
- `GET /api/languages`: the supported languages, `{ code, name }` with ISO 639-1 codes.

## The daily limit

Cloudflare gives the whole Flisk account 10,000 free Workers AI neurons a day, and Search, Chat, Inference and others use the same ones. This site stops at its own share, `AI_SHARE_NEURONS` in `wrangler.toml`, so it cannot use up theirs. `src/share.js` counts about what a call will cost before it runs, and corrects it with the tokens the answer says it used. When the share or the account's allowance is used up, the page says so and when translations are back. Translations already in the cache keep working. The shares of all services: [ADR-0012](https://github.com/flisk-sh/.github/blob/main/docs/adr/0012-each-service-has-a-share-of-the-free-ai.md).

## Make it a search engine in Dia/Chrome/Edge/Firefox

The site publishes an OpenSearch descriptor at `https://translate.flisk.si/opensearch.xml` (search template `https://translate.flisk.si/?q={searchTerms}`), and every page advertises it with a `<link rel="search">` tag.

- **Dia** (and any Chromium browser: Chrome, Edge): open `https://translate.flisk.si`, then go to Settings, Search engine, Manage search engines. The site should appear under "Add search engine", or add it by hand: name `Flisk Translate`, shortcut `tr`, URL `https://translate.flisk.si/?q=%s`. Then type `tr`, a space, and your text in the address bar.
- **Firefox**: open the site and use the address bar's "Add search engine" entry, then give it the keyword `tr` in Settings, Search.

The address bar sends only the text, so the translation goes into your browser's first language (from `Accept-Language`), or English.

```bash
bun test
bun run dev        # http://localhost:8801, a local stand-in answers instead of Workers AI
bun run check      # wrangler dry-run bundle
```

The icon is at `/icon-512.png` and `/icon-16.png` (delivered from flisk-sh/flisk-emoji as `src/icon.js` and `src/icon-512.js`: change the drawing there).
