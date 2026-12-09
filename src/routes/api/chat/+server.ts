import { randomUUID } from 'node:crypto';
import { json } from '@sveltejs/kit';
import { messagesAfter, summaryPreamble } from '#lib/chat/compaction';
import { contextUsage } from '#lib/chat/context';
import { composeInstructions } from '#lib/chat/instructions';
import { buildPayload } from '#lib/chat/payload';
import {
	MAX_BODY_BYTES,
	validateChatRequest
} from '#lib/server/chat-validation';
import { getDatabase } from '#lib/server/db';
import {
	createOllamaClient,
	getOllamaConfig,
	getOllamaStatus
} from '#lib/server/ollama';
import {
	appendMessage,
	createSession,
	deleteMessage,
	getSession,
	isRunning,
	markRunning
} from '#lib/server/sessions';
import { getSettings } from '#lib/server/settings';
import type {
	ChatPayloadMessage,
	ChatStreamEvent,
	ChatTurnStats,
	SessionSummary
} from '#lib/types';
import type { RequestHandler } from './$types';

const encoder = new TextEncoder();

function encodeEvent(event: ChatStreamEvent): Uint8Array {
	return encoder.encode(`${JSON.stringify(event)}\n`);
}

export const POST: RequestHandler = async ({ request }) => {
	const declaredLength = Number(request.headers.get('content-length') ?? 0);
	if (declaredLength > MAX_BODY_BYTES) {
		return json({ error: 'Request is too large.' }, { status: 413 });
	}

	let body: unknown;
	try {
		const text = await request.text();
		// Content-Length can be absent (chunked); check the real size too.
		if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) {
			return json({ error: 'Request is too large.' }, { status: 413 });
		}
		body = JSON.parse(text);
	} catch {
		return json({ error: 'Invalid JSON request body.' }, { status: 400 });
	}

	const validated = validateChatRequest(body);
	if (!validated.ok) {
		return json({ error: validated.error }, { status: 400 });
	}
	const { message, sessionId, regenerate } = validated.data;

	const db = getDatabase();
	const existing = sessionId ? getSession(db, sessionId) : null;
	if (sessionId && !existing) {
		return json({ error: 'That session no longer exists.' }, { status: 404 });
	}
	if (sessionId && isRunning(sessionId)) {
		return json(
			{ error: 'This session is still replying. Wait for it to finish.' },
			{ status: 409 }
		);
	}

	// Regenerate replaces the session's last reply, which must answer a user
	// message; anything else has nothing to regenerate.
	const saved = existing?.messages ?? [];
	const lastReply = saved.at(-1);
	const lastPrompt = saved.at(-2);
	if (
		regenerate &&
		(lastReply?.role !== 'assistant' || lastPrompt?.role !== 'user')
	) {
		return json(
			{ error: 'There is no reply to regenerate in this session.' },
			{ status: 409 }
		);
	}

	const { host, defaultModel, numCtx, idleTimeoutMs } = getOllamaConfig();

	// A full session is never sent: Ollama would silently drop its oldest
	// messages. The owner compacts it or starts a new one. Regenerating is
	// allowed, because it resends a prompt that already fitted.
	const compaction = existing?.compaction ?? null;
	if (!regenerate && contextUsage(saved, numCtx, compaction).level === 'full') {
		return json(
			{
				error:
					'This session has filled its context window. Compact it or start a new session.',
				code: 'session_full'
			},
			{ status: 409 }
		);
	}
	// One model, chosen by the owner in OLLAMA_MODEL; the browser cannot pick.
	const model = defaultModel;

	// Only models already installed may run: a request must not make Ollama
	// pull or load anything the owner did not put there.
	const status = await getOllamaStatus();
	if (status.ok && !status.models.includes(model)) {
		return json(
			{ error: `Model "${model}" is not installed in Ollama.` },
			{ status: 400 }
		);
	}

	// From here the turn is saved: the user's message first, the reply's
	// outcome (done, stopped or error) when the stream ends.
	const session: SessionSummary = existing ?? createSession(db, message);
	let history: ChatPayloadMessage[];
	let userMessageId: string;
	if (regenerate && lastReply && lastPrompt) {
		deleteMessage(db, lastReply.id);
		history = buildPayload(messagesAfter(saved.slice(0, -1), compaction));
		userMessageId = lastPrompt.id;
	} else {
		history = buildPayload([
			...messagesAfter(saved, compaction),
			{
				id: 'pending',
				role: 'user',
				content: message,
				status: 'done',
				createdAt: Date.now()
			}
		]);
		userMessageId = appendMessage(db, session.id, {
			role: 'user',
			content: message,
			status: 'done'
		}).id;
	}
	// The character's standing instructions lead every request, then the
	// summary of anything compacted. An untouched character in an uncompacted
	// session adds nothing.
	const system = [
		composeInstructions(getSettings(db)),
		compaction ? summaryPreamble(compaction.summary) : ''
	]
		.filter(Boolean)
		.join('\n\n');
	if (system) {
		history = [{ role: 'system', content: system }, ...history];
	}
	const assistantMessageId = randomUUID();

	const client = createOllamaClient(host);
	// Until the stream exists (the model may still be loading), aborting the
	// client is the only way to stop the request.
	let abortOllama: () => void = () => client.abort?.();
	let cancelled = false;
	// Set by POST /api/sessions/<id>/stop, from any view of this session.
	let stopRequested = false;
	markRunning(session.id, true, () => {
		stopRequested = true;
		abortOllama();
	});
	const onAbort = () => abortOllama();
	request.signal.addEventListener('abort', onAbort, { once: true });

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			const send = (event: ChatStreamEvent) => {
				if (!cancelled) controller.enqueue(encodeEvent(event));
			};
			const stopped = () =>
				cancelled || stopRequested || request.signal.aborted;

			let content = '';
			let thinking = '';
			let stats: ChatTurnStats | undefined;
			let error: string | undefined;
			let finished = false;

			// Ends the reply when Ollama goes silent for too long.
			let timedOut = false;
			let idleTimer: ReturnType<typeof setTimeout> | undefined;
			const touch = () => {
				clearTimeout(idleTimer);
				idleTimer = setTimeout(() => {
					timedOut = true;
					abortOllama();
				}, idleTimeoutMs);
			};
			let thinkingStart: number | undefined;
			let thinkingMs: number | undefined;
			const closeThinking = () => {
				if (thinkingStart !== undefined && thinkingMs === undefined) {
					thinkingMs = Date.now() - thinkingStart;
				}
			};

			send({
				type: 'session',
				session: {
					id: session.id,
					title: session.title,
					titleSource: session.titleSource,
					updatedAt: session.updatedAt,
					running: true
				},
				userMessageId,
				assistantMessageId
			});

			try {
				if (!status.ok) {
					throw new Error('Ollama is not reachable.');
				}
				touch();
				const ollamaStream = await client.chat({
					model,
					messages: history,
					stream: true,
					options: { num_ctx: numCtx }
				});
				abortOllama = () => ollamaStream.abort();
				if (stopped() || timedOut) ollamaStream.abort();

				for await (const chunk of ollamaStream) {
					if (stopped() || timedOut) break;
					touch();

					const thinkingDelta = chunk.message?.thinking;
					if (thinkingDelta) {
						thinkingStart ??= Date.now();
						thinking += thinkingDelta;
						send({ type: 'thinking', delta: thinkingDelta });
					}

					const contentDelta = chunk.message?.content;
					if (contentDelta) {
						closeThinking();
						content += contentDelta;
						send({ type: 'content', delta: contentDelta });
					}

					if (chunk.done) {
						finished = true;
						closeThinking();
						stats = {
							thinkingMs,
							model: chunk.model || model,
							promptTokens: chunk.prompt_eval_count,
							evalTokens: chunk.eval_count,
							totalDurationMs: chunk.total_duration
								? Math.round(chunk.total_duration / 1_000_000)
								: undefined
						};
						send({ type: 'done', stats });
					}
				}
			} catch (caught) {
				if (!stopped() && !timedOut) {
					error =
						caught instanceof Error ? caught.message : 'Ollama stream failed.';
					send({ type: 'error', error });
				}
			} finally {
				clearTimeout(idleTimer);
				request.signal.removeEventListener('abort', onAbort);
				if (timedOut && !finished) {
					error = 'Ollama stopped responding.';
					send({ type: 'error', error });
				}
				const outcome = error
					? 'error'
					: stopped() && !finished
						? 'stopped'
						: 'done';
				try {
					appendMessage(
						db,
						session.id,
						{
							role: 'assistant',
							content,
							thinking,
							status: outcome,
							error,
							stats
						},
						assistantMessageId
					);
				} catch (saveError) {
					// The session may have been deleted mid-reply; nothing to save into.
					console.warn(
						JSON.stringify({
							event: 'reply_not_saved',
							session: session.id,
							reason: saveError instanceof Error ? saveError.message : 'unknown'
						})
					);
				}
				markRunning(session.id, false);
				if (!cancelled) controller.close();
			}
		},
		cancel() {
			cancelled = true;
			abortOllama();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'application/x-ndjson; charset=utf-8',
			'Cache-Control': 'no-cache, no-transform',
			'X-Accel-Buffering': 'no'
		}
	});
};
