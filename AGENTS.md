# gibstradamus: rules for agents

Entry point for any coding agent working in this repository.

## What this is

A single-user, local-only AI chat app. SvelteKit (Svelte 5 runes) and strict TypeScript, streaming replies from a local Ollama over NDJSON, rendering them with `marked`, `dompurify` and `shiki`, styled by the vendored Skill Monger design system. It has one owner and no support promise: other people get it only by forking. Agents most often get this wrong: model output is untrusted input, and "local-only" is a trust boundary that must be enforced in code, not assumed.

## Layout

- `src/routes/+layout.svelte`: the app frame (sidebar, rail, drawer, shortcuts). `+page.svelte` is a new session; `s/[id]/` opens a saved one. Both render `src/lib/components/ChatView.svelte`.
- `src/lib/components/Sidebar.svelte`: the Sessions list, search, row menu, rename and delete, and the Settings button at its foot.
- `src/lib/components/SettingsPanel.svelte`: the settings panel (Character, About you, Context). `src/lib/chat/instructions.ts` turns the settings into the model's standing instructions; `src/lib/server/settings.ts` stores and validates them.
- `src/routes/api/chat/+server.ts`: takes one new message, reads history from the database, streams Ollama as NDJSON events, saves both turns.
- `src/routes/api/sessions/`: list and search (`GET`), rename (`PATCH`), delete (`DELETE`), model title (`POST [id]/title`), stop a running reply (`POST [id]/stop`), compact (`POST [id]/compact`).
- `src/lib/chat/compaction.ts`: where a session is cut and how the summary is asked for and handed back. `src/lib/chat/context.ts` measures how full the window is.
- `src/lib/chat/`: pure stream logic (`buildPayload`, `applyStreamEvent`) and shared client state. Keep logic here, not in components, so it can be unit tested.
- `src/lib/server/`: Ollama config and client, request validation, the SQLite database (`db.ts`, migrations) and session queries (`sessions.ts`). Server only.
- `.data/`: the local session database (gitignored; `GIBSTRADAMUS_DB` moves it).
- `src/lib/utils/`: NDJSON parser, markdown pipeline, Shiki, time formatting.
- `static/design-system/`: vendored copy of Skill Monger from `gdh-dev/apps/desktop/ui/design-system/`. Do not edit it by hand; use its classes. Its CSS is loaded once, by the import in `src/routes/+layout.svelte`, which the build bundles into one hashed, compressed file; do not add a `<link>` to it. Its two scripts load deferred from `src/app.html`.
- Tests sit next to the code as `*.test.ts` (Vitest, node environment).
- `e2e/`: Playwright browser tests (`*.e2e.ts`) against the built app and `e2e/fake-ollama.mjs`, a stand-in Ollama with fixed replies. They use the installed Chrome and a throwaway database in `.e2e-data/`.
- `DESIGN.md`: how this app uses the design system. Read it before adding UI.

## Run and verify

```
pnpm install
pnpm dev
pnpm test:e2e    # browser tests only (builds first; ports 4319 and 4320)
pnpm gate        # lint, typecheck, unit tests, build, browser tests: the check command
```

## Done means checked

- Never say a task is done until `pnpm gate` passes on the final state of the files. Show its output. Report only checks you ran.
- A failing check is fixed, never skipped, silenced or deleted.
- New behavior gets a test in the same change. A bug that shipped gets a regression test.
- Review your own change against this file before handing it over.

## Contracts a change must keep

1. **History sent to Ollama has no empty or errored turns.** Enforced by `src/lib/chat/payload.test.ts`.
2. **Stopping a reply aborts the Ollama request.** Enforced by `src/routes/api/chat/server.test.ts`.
3. **Every Ollama call sets the same `num_ctx`.** Chat and titles alike; a different window makes Ollama reload the model. Ollama's default window silently drops long history. Enforced by `src/routes/api/chat/server.test.ts`.
4. **Model output never reaches the DOM unsanitized.** Raw HTML is escaped, links are limited to http, https and mailto, and every `{@html}` carries a comment saying why its content is trusted. Enforced by `src/lib/utils/markdown.test.ts` for the markdown path; check `{@html}` sites by hand.
5. **One bad stream line does not end a reply.** Enforced by `src/lib/utils/stream.test.ts`.
6. **Local-only is enforced, not assumed.** There are no accounts, so `src/hooks.server.ts` is the trust boundary: every request must name a loopback `Host` (blocks LAN access and DNS rebinding), and any non-GET with an `Origin` must come from a loopback origin. `pnpm start` binds `127.0.0.1`. Never widen either without a decision record. Enforced by `src/lib/server/boundary.test.ts`.
7. **Requests are capped and only installed models run.** `/api/chat` takes one message of at most 200,000 characters in a 2 MB body; rename and title bodies are capped at 16 KB; session ids must be UUIDs. The model must appear in Ollama's list, so a request can never make Ollama pull a model. Enforced by `src/lib/server/chat-validation.test.ts`, `src/routes/api/chat/server.test.ts` and `src/routes/api/sessions/sessions.test.ts`.
8. **CSP stays nonce-based for scripts.** `vite.config.ts` sets `kit.csp`; `'unsafe-inline'` is allowed for styles only (Shiki and the icon sprite emit style attributes), never for scripts. Not enforced by a test: check the `content-security-policy` header with `curl -I` after changing it.
9. **Every turn is saved, whatever happens.** The user message is saved before Ollama is called; the reply is saved as done, stopped or error when the stream ends, including when Ollama is unreachable. Enforced by `src/routes/api/chat/server.test.ts`.
10. **Schema changes are new migrations.** Append a step to `MIGRATIONS` in `src/lib/server/db.ts`; never edit a shipped one. All SQL uses placeholders; search input goes through `toFtsQuery`, which quotes every word. Enforced by `src/lib/server/sessions.test.ts`.
11. **A model title never replaces the owner's.** Titles start as the first message, the model may replace that once, and a rename always wins. Enforced by `src/lib/server/sessions.test.ts` and `src/routes/api/sessions/sessions.test.ts`.
12. **Retry and Regenerate replace the last reply; they never add a turn.** `/api/chat` with `regenerate` deletes the session's last reply and answers the same history again, and refuses when the session does not end in a reply. Enforced by `src/routes/api/chat/server.test.ts`.
13. **A silent reply ends.** If Ollama sends nothing for `OLLAMA_IDLE_TIMEOUT` seconds the request is aborted and the reply is saved as an error. Enforced by `src/routes/api/chat/server.test.ts`.
14. **The transcript is not a live region; one announcer is.** A finished reply is spoken once through the polite status region in `ChatView.svelte` (`toAnnouncement`), failures through `role="alert"`, and "Working" once per turn. Never put `aria-live` or `role="log"` on streaming text. Every message has a visually hidden heading, and every control has a name. `toAnnouncement` is enforced by `src/lib/utils/turn.test.ts`; the rest is checked by hand with the keyboard and a screen reader.
15. **A streaming reply does not redo finished work.** Tokens are applied once per frame (`coalesceEvents`), and settled markdown blocks are rendered once and kept (`createStreamingMarkdown`); the finished reply gets one exact render. The streamed result must match a full render at every step. Enforced by `src/lib/utils/markdown.test.ts` and `src/lib/chat/batch.test.ts`.
16. **Every change request carries a JSON body.** Use `sendJson` (`src/lib/chat/api.ts`) for POST, PATCH and DELETE. A built SvelteKit app refuses those without a content type, so a bodiless request works under `pnpm dev` and returns 403 under `pnpm start`. Enforced by `src/lib/chat/api.test.ts` and by `e2e/chat.e2e.ts`, which runs the built app.
17. **What works in dev must be proven in the build.** A change to sending, saving, stopping, retrying, renaming or deleting gets a browser test in `e2e/`. Enforced by `pnpm gate`.
18. **The character's settings are capped and validated on the server.** Name 40 characters, greeting 120, personality 4,000, notes 8,000; dials and choices come from fixed lists; unknown keys are refused. Enforced by `src/lib/server/settings.test.ts`.
19. **An untouched character sends nothing.** `composeInstructions` returns an empty string for the defaults, so no system message is added. Enforced by `src/lib/chat/instructions.test.ts` and `src/routes/api/chat/server.test.ts`.
20. **A full session is never sent.** When the latest reply left less than 5% of the window, `/api/chat` refuses a new message with `code: "session_full"`; the owner compacts or starts a new session. Ollama must never be left to drop old messages silently. Regenerating is still allowed. Enforced by `src/routes/api/chat/server.test.ts` and `e2e/context.e2e.ts`.
21. **Compaction deletes nothing and a failure changes nothing.** It records a summary and the last message it covers; every message stays stored, shown and searchable, and the model receives the summary plus what follows. The last two exchanges are always kept word for word. Enforced by `src/lib/chat/compaction.test.ts`, `src/routes/api/sessions/sessions.test.ts` and `e2e/context.e2e.ts`.

## Decisions already made

- Local-only, single user. No accounts, no hosting.
- Test class A (the gdh-dev testing standard): unit tests on logic, route tests on the API, negative tests per boundary, and Playwright browser tests on send, reload, retry, stop, search and delete.
- Biome for lint and format, not ESLint and Prettier.
- Skill Monger design system, dark only. The sidebar follows its app frame and workspace browser (280px, 56px rail under 1024px, drawer under 768px).
- One model: the one in `OLLAMA_MODEL`. There is no model picker, and the server ignores any model the browser names. The composer shows how full the context window is (`contextUsage`, a bar and a percentage), not the model's name.
- The whole design-system stylesheet is loaded, not a trimmed subset. This repo is the stable base of a larger personal project that will use more of the system; do not trim it for size.
- The chat view measures itself and publishes its sizes as CSS variables. That is how the design system expects a page to work, and the owner wants it kept; it is not a defect to fix.
- Conversation text is sized from the design system's content-size tokens; sidebar and other chrome keep fixed pixel sizes.
- Supported browsers are Chromium-based ones: Chrome, Edge and the like. Safari and Firefox are not targets, so Chromium-only CSS (anchor positioning, popover) is fine and no work is owed to make them match.
- One character, not several. Its name replaces "gibstradamus" in the conversation (empty session, message headings, announcements, the composer's placeholder); the sidebar brand and tab titles stay "gibstradamus".
- The settings panel's open tab lives in layout state, not `page.state`: reloading data clears `page.state` and would close the panel on every save. Back still closes it through `popstate`.
- When a session is full the default is to stop and ask; compacting automatically is a setting. The window size is fixed by `OLLAMA_NUM_CTX` and is not a setting.
- The chat view uses the server's message ids once a turn is accepted, so anything the server refers to by id (a compaction's cut) lines up without a reload.
- Sessions are stored in `node:sqlite` (built in, no dependency), searched with FTS5.
- Deleting a session asks first, in a dialog.
- `main` plus tags; no `dev`/`stable` promotion flow, because nothing deploys.

## Needs my approval first

- Installing or upgrading a dependency.
- Deleting files, rewriting git history, pushing.

## Secrets

None are needed. `.env` holds only `OLLAMA_HOST`, `OLLAMA_MODEL`, `OLLAMA_NUM_CTX`, `OLLAMA_IDLE_TIMEOUT` and `GIBSTRADAMUS_DB`; it is gitignored, and `.env.example` lists every variable.

## Docs to update with a change

- `.env.example` and `README.md`: when a variable is added or its default changes.
- This file: when a contract or decision changes.
