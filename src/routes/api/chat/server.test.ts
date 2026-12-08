import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ChatStreamEvent } from '#lib/types';
import { readChatStream } from '#lib/utils/stream';

const chat = vi.fn();
const abort = vi.fn();
const getOllamaStatus = vi.fn();

vi.mock('#lib/server/ollama', () => ({
	getOllamaConfig: () => ({
		host: 'http://127.0.0.1:11434',
		defaultModel: 'test-model',
		numCtx: 65536
	}),
	createOllamaClient: () => ({ chat }),
	getOllamaStatus: () => getOllamaStatus()
}));

const { POST } = await import('./+server');

type Chunk = {
	message?: { content?: string; thinking?: string };
	done?: boolean;
	model?: string;
	eval_count?: number;
	prompt_eval_count?: number;
	total_duration?: number;
};

function ollamaStream(chunks: Chunk[], failAfter?: Error) {
	return {
		abort,
		async *[Symbol.asyncIterator]() {
			for (const chunk of chunks) yield chunk;
			if (failAfter) throw failAfter;
		}
	};
}

function post(body: unknown, signal?: AbortSignal) {
	const request = new Request('http://localhost/api/chat', {
		method: 'POST',
		headers: { 'Content-Type': 'application/json' },
		body: typeof body === 'string' ? body : JSON.stringify(body),
		signal
	});
	// biome-ignore lint/suspicious/noExplicitAny: minimal RequestEvent for the handler
	return POST({ request } as any);
}

async function events(response: Response): Promise<ChatStreamEvent[]> {
	const out: ChatStreamEvent[] = [];
	if (!response.body) return out;
	for await (const event of readChatStream(response.body)) out.push(event);
	return out;
}

const hello = { messages: [{ role: 'user', content: 'Hi' }] };

beforeEach(() => {
	chat.mockReset();
	abort.mockReset();
	getOllamaStatus.mockReset();
	getOllamaStatus.mockResolvedValue({
		ok: true,
		host: 'http://127.0.0.1:11434',
		defaultModel: 'test-model',
		models: ['test-model', 'other-model']
	});
});

describe('POST /api/chat', () => {
	it('streams thinking, content and done stats as NDJSON', async () => {
		chat.mockResolvedValue(
			ollamaStream([
				{ message: { thinking: 'Hmm' } },
				{ message: { content: 'Hello' } },
				{
					done: true,
					model: 'test-model',
					eval_count: 5,
					prompt_eval_count: 9,
					total_duration: 2_000_000
				}
			])
		);

		const response = await post(hello);
		expect(response.headers.get('Content-Type')).toContain(
			'application/x-ndjson'
		);
		expect(await events(response)).toEqual([
			{ type: 'thinking', delta: 'Hmm' },
			{ type: 'content', delta: 'Hello' },
			{
				type: 'done',
				stats: {
					model: 'test-model',
					promptTokens: 9,
					evalTokens: 5,
					totalDurationMs: 2
				}
			}
		]);
	});

	it('sends the configured context window to Ollama', async () => {
		chat.mockResolvedValue(ollamaStream([{ done: true }]));
		await events(await post(hello));
		expect(chat).toHaveBeenCalledWith(
			expect.objectContaining({ options: { num_ctx: 65536 } })
		);
	});

	it('turns a mid-stream failure into an error event after the text so far', async () => {
		chat.mockResolvedValue(
			ollamaStream(
				[{ message: { content: 'Par' } }],
				new Error('model crashed')
			)
		);
		expect(await events(await post(hello))).toEqual([
			{ type: 'content', delta: 'Par' },
			{ type: 'error', error: 'model crashed' }
		]);
	});

	it('aborts the Ollama stream when the client cancels', async () => {
		chat.mockResolvedValue(
			ollamaStream([
				{ message: { content: 'a' } },
				{ message: { content: 'b' } }
			])
		);
		const response = await post(hello);
		await response.body?.cancel();
		expect(abort).toHaveBeenCalled();
	});

	it('returns 502 when Ollama cannot be reached', async () => {
		chat.mockRejectedValue(new Error('connect ECONNREFUSED'));
		const response = await post(hello);
		expect(response.status).toBe(502);
	});

	it('rejects invalid JSON and empty content with 400 before calling Ollama', async () => {
		expect((await post('{nope')).status).toBe(400);
		expect(
			(await post({ messages: [{ role: 'assistant', content: '' }] })).status
		).toBe(400);
		expect(chat).not.toHaveBeenCalled();
	});

	it('rejects a model that is not installed, without calling chat', async () => {
		const response = await post({ ...hello, model: 'evil/pull-me' });
		expect(response.status).toBe(400);
		expect(chat).not.toHaveBeenCalled();
	});

	it('accepts another installed model', async () => {
		chat.mockResolvedValue(ollamaStream([{ done: true }]));
		await events(await post({ ...hello, model: 'other-model' }));
		expect(chat).toHaveBeenCalledWith(
			expect.objectContaining({ model: 'other-model' })
		);
	});

	it('returns 502 when Ollama cannot list models', async () => {
		getOllamaStatus.mockResolvedValue({
			ok: false,
			host: '',
			defaultModel: 'test-model',
			models: []
		});
		expect((await post(hello)).status).toBe(502);
		expect(chat).not.toHaveBeenCalled();
	});

	it('rejects a body over the size cap with 413', async () => {
		const huge = 'x'.repeat(2 * 1024 * 1024 + 1);
		const response = await post({
			messages: [{ role: 'user', content: huge }]
		});
		expect(response.status).toBe(413);
		expect(chat).not.toHaveBeenCalled();
	});
});
