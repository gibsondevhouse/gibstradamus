# gibstradamus

Local AI chatbot built with SvelteKit, Skill Monger's design system, and Ollama.

## Stack

- **Framework:** SvelteKit (Svelte 5 runes) + strict TypeScript (`pnpm`)
- **UI Kit:** Skill Monger Design System (`static/design-system/`)
- **Model Layer:** Official `ollama` JS SDK (`POST /api/chat` NDJSON streaming)
- **Rendering:** `marked` + `dompurify` + `shiki` (`css-variables` theme)
- **Quality:** Biome (`pnpm lint`), `svelte-check` (`pnpm check`), Vitest (`pnpm test`), `pnpm gate`

## Run locally

```bash
pnpm install
pnpm dev
```

Optional overrides in `.env` (defaults shown in `.env.example`):

- `OLLAMA_HOST=http://127.0.0.1:11434`
- `OLLAMA_MODEL=gemma4:e4b-it-qat`
- `OLLAMA_IDLE_TIMEOUT=180` (seconds a reply may go silent before it is ended as failed; raise it for slow model loads)
- `GIBSTRADAMUS_DB=.data/gibstradamus.db` (where sessions are saved; the folder is gitignored)
- `OLLAMA_NUM_CTX=131072` (context window sent to Ollama; its own default is far smaller and silently drops long history)

## Verify

```bash
pnpm gate
```

`pnpm gate` runs lint, type checks, unit tests, a build and the browser tests. The browser tests (`pnpm test:e2e`) need Google Chrome installed; they run against a fake Ollama, so they do not need a model.

## Support and licence

This is a personal, single-user tool with no support promise. Fork it if it's useful. MIT licensed (see `LICENSE`); the design system in `static/design-system/` carries its own MIT notice.
