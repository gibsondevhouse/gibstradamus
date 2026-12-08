# gibstradamus: rules for agents

Entry point for any coding agent working in this repository.

## What this is

A single-user, local-only AI chat app. SvelteKit (Svelte 5 runes) and strict TypeScript, streaming replies from a local Ollama over NDJSON, rendering them with `marked`, `dompurify` and `shiki`, styled by the vendored Skill Monger design system. It has one owner and no support promise: other people get it only by forking. Agents most often get this wrong: model output is untrusted input, and "local-only" is a trust boundary that must be enforced in code, not assumed.

## Layout

- `src/routes/+page.svelte`: the chat page (transcript, composer, stream loop).
- `src/routes/api/chat/+server.ts`: validates the request, streams Ollama as NDJSON events.
- `src/lib/chat/`: pure stream logic (`buildPayload`, `applyStreamEvent`). Keep logic here, not in components, so it can be unit tested.
- `src/lib/server/`: Ollama config and client, request validation. Server only.
- `src/lib/utils/`: NDJSON parser, markdown pipeline, Shiki, time formatting.
- `static/design-system/`: vendored copy of Skill Monger from `gdh-dev/apps/desktop/ui/design-system/`. Do not edit it by hand; use its classes.
- Tests sit next to the code as `*.test.ts` (Vitest, node environment).

## Run and verify

```
pnpm install
pnpm dev
pnpm gate        # lint, typecheck, test, build: the check command
```

## Done means checked

- Never say a task is done until `pnpm gate` passes on the final state of the files. Show its output. Report only checks you ran.
- A failing check is fixed, never skipped, silenced or deleted.
- New behavior gets a test in the same change. A bug that shipped gets a regression test.
- Review your own change against this file before handing it over.

## Contracts a change must keep

1. **History sent to Ollama has no empty or errored turns.** Enforced by `src/lib/chat/payload.test.ts`.
2. **Stopping a reply aborts the Ollama request.** Enforced by `src/routes/api/chat/server.test.ts`.
3. **Every request sets `num_ctx`.** Ollama's default window silently drops long history. Enforced by `src/routes/api/chat/server.test.ts`.
4. **Model output never reaches the DOM unsanitized.** Raw HTML is escaped, links are limited to http, https and mailto, and every `{@html}` carries a comment saying why its content is trusted. Enforced by `src/lib/utils/markdown.test.ts` for the markdown path; check `{@html}` sites by hand.
5. **One bad stream line does not end a reply.** Enforced by `src/lib/utils/stream.test.ts`.
6. **Local-only is enforced, not assumed.** There are no accounts, so `src/hooks.server.ts` is the trust boundary: every request must name a loopback `Host` (blocks LAN access and DNS rebinding), and any non-GET with an `Origin` must come from a loopback origin. `pnpm start` binds `127.0.0.1`. Never widen either without a decision record. Enforced by `src/lib/server/boundary.test.ts`.
7. **`/api/chat` is capped and only runs installed models.** 2 MB body, 500 messages, 200,000 characters per message, and the model must appear in Ollama's list, so a request can never make Ollama pull a model. Enforced by `src/lib/server/chat-validation.test.ts` and `src/routes/api/chat/server.test.ts`.
8. **CSP stays nonce-based for scripts.** `vite.config.ts` sets `kit.csp`; `'unsafe-inline'` is allowed for styles only (Shiki and the icon sprite emit style attributes), never for scripts. Not enforced by a test: check the `content-security-policy` header with `curl -I` after changing it.

## Decisions already made

- Local-only, single user. No accounts, no hosting.
- Test class A (the gdh-dev testing standard): unit tests on logic, route tests on `/api/chat`, negative tests per boundary; Playwright E2E on the send path is still owed.
- Biome for lint and format, not ESLint and Prettier.
- Skill Monger design system, dark only.
- `main` plus tags; no `dev`/`stable` promotion flow, because nothing deploys.

## Needs my approval first

- Installing or upgrading a dependency.
- Deleting files, rewriting git history, pushing.

## Secrets

None are needed. `.env` holds only `OLLAMA_HOST`, `OLLAMA_MODEL` and `OLLAMA_NUM_CTX`; it is gitignored, and `.env.example` lists every variable.

## Docs to update with a change

- `.env.example` and `README.md`: when a variable is added or its default changes.
- This file: when a contract or decision changes.
