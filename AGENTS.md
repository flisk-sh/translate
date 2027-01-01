# AGENTS.md

translate.flisk.si: a Cloudflare Worker (`src/index.js`). No secrets, no dependencies. The one stored thing is how many neurons the site used today (a Durable Object, `src/share.js`): one number.

- Check before you push: `bun test` and `bunx wrangler@4 deploy --dry-run --outdir dist-worker` (CI runs both).
- Run locally: `bun run dev` (port 8801, a stand-in AI answers). `wrangler dev` does not work under Bun.
- `wrangler deploy` is the user's call. Never run it without asking.
- Translations come from Workers AI (the `AI` binding) and are cached 24 hours in the Cache API. The free allowance is shared with search.flisk.si and chat.flisk.si: keep one non-streaming call per text (two from Cyrillic into Slovenian, Croatian, Bosnian and Polish, which go through English: `needsEnglish()`; other pairs only when the answer is still in Cyrillic), keep `max_tokens` sized to the input, keep the cache in front of it, and call the model only through `sharedAI()`, which stops at this site's share (`AI_SHARE_NEURONS`). Tests use a fake AI and a fake cache and never call a live service.
- The text to translate is untrusted: it goes only inside the `<text>` tags of the prompt (`src/translate.js`), and everything printed on a page goes through `esc()`.

<!-- gel:principles:start -->
## Flisk principles

These hold for every Flisk repository. This repository's own documents win where they differ.

- Before you change what a person sees, or decide what to build: [product principles](https://github.com/flisk-sh/.github/blob/main/docs/PRODUCT.md) and [design principles](https://github.com/flisk-sh/.github/blob/main/docs/DESIGN.md).
- Before you add or change what a person can do on a product: [a program can do it too](https://github.com/flisk-sh/.github/blob/main/docs/PRODUCT.md#a-program-can-use-it-too), through one main way in (a script tag or SDK, an HTTP API, or MCP, chosen by who uses it), or with a written reason why not.
- Before you add or judge a security measure: the [threat model](https://github.com/flisk-sh/.github/blob/main/docs/SECURITY.md). It says what we accept, too.
- Before you name a thing, in code or on a page: the [shared glossary](https://github.com/flisk-sh/.github/blob/main/docs/GLOSSARY.md). One thing has one word in every repository, and here the shared word wins over a repository's own.
- Before you open a pull request: run `/code-review` on the change and check the result in the running product ([why](https://github.com/flisk-sh/.github/blob/main/docs/adr/0009-claude-reviews-and-the-merge-job-approves.md)).
- A pull request that fixes a bug names the kind of mistake and what keeps it away, each on a line of its own in its description: `Mistake: list-read-one-page` and `Keeps: rule unread-page`. The second time a kind is seen, a test of one case is not enough ([why](https://github.com/flisk-sh/gel/blob/main/docs/adr/0105-a-fix-says-what-keeps-its-mistake-away.md)).
- A pull request that waits for the owner stays a draft and says for what, on a line of its own in its description: `Waits for: the owner, to say if it goes live`. Without that line it counts as forgotten after three hours ([why](https://github.com/flisk-sh/gel/blob/main/docs/adr/0057-a-draft-that-waits-for-the-owner-is-told-from-a-forgotten-one.md)).

GEL writes this block. Change it [in flisk-sh/gel](https://github.com/flisk-sh/gel/blob/main/lib/batch/principles.mjs).
<!-- gel:principles:end -->
