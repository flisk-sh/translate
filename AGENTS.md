# AGENTS.md

translate.flisk.si: a Cloudflare Worker (`src/index.js`). No database, no secrets, no dependencies.

- Check before you push: `bun test` and `bunx wrangler@4 deploy --dry-run --outdir dist-worker` (CI runs both).
- Run locally: `bun run dev` (port 8801, a stand-in AI answers). `wrangler dev` does not work under Bun.
- `wrangler deploy` is the user's call. Never run it without asking.
- Translations come from Workers AI (the `AI` binding) and are cached 24 hours in the Cache API. The free allowance is shared with search.flisk.si and chat.flisk.si: keep one non-streaming call per text, keep `max_tokens` sized to the input, and keep the cache in front of it. Tests use a fake AI and a fake cache and never call a live service.
- The text to translate is untrusted: it goes only inside the `<text>` tags of the prompt (`src/translate.js`), and everything printed on a page goes through `esc()`.
