import { json } from '@sveltejs/kit';
import type { AbortableAsyncIterator, ChatResponse } from 'ollama';
import {
	MAX_BODY_BYTES,
	validateChatRequest
} from '#lib/server/chat-validation';
import {
	createOllamaClient,
	getOllamaConfig,
	getOllamaStatus
} from '#lib/server/ollama';
import type { ChatStreamEvent } from '#lib/types';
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

	const { host, defaultModel, numCtx } = getOllamaConfig();
	const model = validated.data.model ?? defaultModel;

	// Only models already installed may run: a request must not make Ollama
	// pull or load anything the owner did not put there.
	const status = await getOllamaStatus();
	if (!status.ok) {
		return json({ error: 'Ollama is not reachable.' }, { status: 502 });
	}
	if (!status.models.includes(model)) {
		return json(
			{ error: `Model "${model}" is not installed in Ollama.` },
			{ status: 400 }
		);
	}

	const client = createOllamaClient(host);

	let ollamaStream: AbortableAsyncIterator<ChatResponse>;
	try {
		ollamaStream = await client.chat({
			model,
			messages: validated.data.messages,
			stream: true,
			options: { num_ctx: numCtx }
		});
	} catch (error) {
		const message =
			error instanceof Error ? error.message : 'Failed to connect to Ollama.';
		return json({ error: message }, { status: 502 });
	}

	const onAbort = () => {
		ollamaStream.abort();
	};
	request.signal.addEventListener('abort', onAbort, { once: true });

	// Set once the consumer cancels; enqueue/close on a cancelled stream throws.
	let cancelled = false;

	const stream = new ReadableStream<Uint8Array>({
		async start(controller) {
			const send = (event: ChatStreamEvent) => {
				if (!cancelled) controller.enqueue(encodeEvent(event));
			};
			try {
				for await (const chunk of ollamaStream) {
					if (cancelled || request.signal.aborted) break;

					const thinkingDelta = chunk.message?.thinking;
					if (thinkingDelta) {
						send({ type: 'thinking', delta: thinkingDelta });
					}

					const contentDelta = chunk.message?.content;
					if (contentDelta) {
						send({ type: 'content', delta: contentDelta });
					}

					if (chunk.done) {
						send({
							type: 'done',
							stats: {
								model: chunk.model || model,
								promptTokens: chunk.prompt_eval_count,
								evalTokens: chunk.eval_count,
								totalDurationMs: chunk.total_duration
									? Math.round(chunk.total_duration / 1_000_000)
									: undefined
							}
						});
					}
				}
			} catch (error) {
				if (!cancelled && !request.signal.aborted) {
					const message =
						error instanceof Error ? error.message : 'Ollama stream failed.';
					send({ type: 'error', error: message });
				}
			} finally {
				request.signal.removeEventListener('abort', onAbort);
				if (!cancelled) controller.close();
			}
		},
		cancel() {
			cancelled = true;
			request.signal.removeEventListener('abort', onAbort);
			ollamaStream.abort();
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
