# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: the owner, on their own Mac, using it as a private daily chat with the models installed in their local Ollama. Nobody else is a user. Anyone else who wants it forks or clones the public repo and runs their own copy.

## Product Purpose

Chat with locally installed Ollama models in a polished interface, with nothing leaving the machine. Success is a chat tool the owner reaches for every day instead of a cloud assistant: fast, durable (conversations survive reloads and are easy to find again), and trustworthy with their data.

## Positioning

Single-user and local-only by design: no accounts, no cloud, no telemetry, no hosted service. The model, the conversations and the server all live on the owner's machine. It is shared only as source, with no support promise; forks inherit whatever ships on `main`.

## Operating Context

- Runs as a SvelteKit app on loopback (`127.0.0.1`) next to a local Ollama (default model `gemma4:e4b-it-qat`, verified at a 131072-token context on the owner's MacBook Air, 16 GB).
- Used in a Chromium-based desktop browser (Chrome, Edge and the like) on the same machine. Safari and Firefox are not targets. Phone width should not break, but it is not the main setting.
- Conversations are called **sessions**.

## Capabilities and Constraints

- Streaming chat with thinking and reply text, stop, retry and regenerate, markdown and highlighted code.
- One model, set by the owner in `OLLAMA_MODEL`; the interface offers no model choice and does not name the model. The composer shows how full the context window is as a bar and a percentage.
- A settings panel shapes one character: its name and greeting, four trait dials (warmth, formality, directness, answer length), a written personality, and standing notes about the owner. The panel shows exactly what the model is told and roughly what it costs in tokens.
- The panel's Context page shows the window asked for and the one Ollama has loaded, where the open session's window goes, and what happens when a session is full: stop and ask (the default) or compact automatically. Compacting has the model summarize everything before the last two exchanges; nothing is deleted.
- Local-only is enforced in code (loopback `Host` and `Origin` checks, `127.0.0.1` bind); see `AGENTS.md`.
- Sessions are saved locally and listed in a left sidebar under **Sessions**, with new-session and search controls on that section's header row. A session's title is written by the local model after the first reply, and can be renamed. Search covers titles and message text.
- Open: anything beyond one person's sessions (sync, sharing, export) is out of scope until the owner asks for it.

## Brand Commitments

- Name: gibstradamus, lowercase.
- Visual system: the vendored Skill Monger design system (`static/design-system/`, specified in `gdh-dev/DESIGN.md`), dark only. Its UI is ported from DeepSeek Harness under MIT; never use DeepSeek's names, marks or brand typeface, and keep `static/design-system/NOTICE.md`.

## Evidence on Hand

None needed: this is a personal tool with no marketing surface. Do not invent users, testimonials or usage figures.

## Product Principles

1. **Local means local.** Nothing leaves the machine, and the boundary is enforced, not assumed.
2. **Never lose a conversation.** Every turn is saved as it happens; errors and stops leave a recoverable session, never a dead end.
3. **Fast to the next message.** The composer is always ready; finding an old session should take one search.
4. **Quiet, precise interface.** The design system leads; additions use its parts before inventing new ones.

## Accessibility & Inclusion

WCAG 2.2 AA, per the gdh-dev a11y checklist: keyboard-complete, announced streaming and errors, reduced-motion fallbacks.
