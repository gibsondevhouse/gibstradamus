import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from '#lib/server/db';
import {
	appendMessage,
	createSession,
	getSession,
	listSessions,
	markRunning,
	saveCompaction,
	stopSession
} from '#lib/server/sessions';
import { saveSettings } from '#lib/server/settings';
import type { ChatStreamEvent } from '#lib/types';
import { readChatStream } from '#lib/utils/stream';

const chat = vi.fn();
const abort = vi.fn();
const getOllamaStatus = vi.fn();
let idleMs = 60_000;
const idleTimeoutMs = () => idleMs;
let db: DatabaseSync;

vi.mock('#lib/server/ollama', () => ({
	getOllamaConfig: () => ({
		host: 'http://127.0.0.1:11434',
		defaultModel: 'test-model',
		numCtx: 65536,
		idleTimeoutMs: idleTimeoutMs()
	}),
	createOllamaClient: () => ({ chat }),
	getOllamaStatus: () => getOllamaStatus()
}));

vi.mock('#lib/server/db', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/server/db')>();
	return { ...actual, getDatabase: () => db };
});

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

/** Waits for the stream's finally block, which saves the reply. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
	db = openDatabase(':memory:');
	chat.mockReset();
	abort.mockReset();
	idleMs = 60_000;
	getOllamaStatus.mockReset();
	getOllamaStatus.mockResolvedValue({
		ok: true,
		host: 'http://127.0.0.1:11434',
		defaultModel: 'test-model',
		models: ['test-model', 'other-model']
	});
});

describe('POST /api/chat', () => {
	it('creates a session on the first message and saves both turns', async () => {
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

		const response = await post({ message: 'Hi there\nsecond line' });
		expect(response.headers.get('Content-Type')).toContain(
			'application/x-ndjson'
		);
		const streamed = await events(response);
		await settle();

		const first = streamed[0];
		expect(first.type).toBe('session');
		if (first.type !== 'session') return;
		expect(first.session).toMatchObject({ title: 'Hi there', running: true });
		// The summary only: never the session's whole history.
		expect(first.session).not.toHaveProperty('messages');
		expect(streamed.slice(1)).toEqual([
			{ type: 'thinking', delta: 'Hmm' },
			{ type: 'content', delta: 'Hello' },
			{
				type: 'done',
				stats: {
					model: 'test-model',
					promptTokens: 9,
					evalTokens: 5,
					totalDurationMs: 2,
					// From the first thinking token to the first reply token.
					thinkingMs: expect.any(Number)
				}
			}
		]);

		const saved = getSession(db, first.session.id);
		expect(saved?.running).toBe(false);
		expect(saved?.messages).toMatchObject([
			{ role: 'user', content: 'Hi there\nsecond line', status: 'done' },
			{
				id: first.assistantMessageId,
				role: 'assistant',
				content: 'Hello',
				thinking: 'Hmm',
				status: 'done',
				stats: { evalTokens: 5 }
			}
		]);
	});

	it('sends the saved history, minus failed replies, with num_ctx', async () => {
		const session = createSession(db, 'Q1');
		appendMessage(db, session.id, {
			role: 'user',
			content: 'Q1',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'assistant',
			content: 'A1',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'user',
			content: 'Q2',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'assistant',
			content: '',
			status: 'error',
			error: 'boom'
		});
		chat.mockResolvedValue(ollamaStream([{ done: true }]));

		await events(await post({ message: 'Q3', sessionId: session.id }));

		expect(chat).toHaveBeenCalledWith(
			expect.objectContaining({
				model: 'test-model',
				options: { num_ctx: 65536 },
				messages: [
					{ role: 'user', content: 'Q1' },
					{ role: 'assistant', content: 'A1' },
					{ role: 'user', content: 'Q2' },
					{ role: 'user', content: 'Q3' }
				]
			})
		);
	});

	it('saves a mid-stream failure as an error reply with the text so far', async () => {
		chat.mockResolvedValue(
			ollamaStream(
				[{ message: { content: 'Par' } }],
				new Error('model crashed')
			)
		);
		const streamed = await events(await post({ message: 'Hi' }));
		await settle();

		expect(streamed.slice(1)).toEqual([
			{ type: 'content', delta: 'Par' },
			{ type: 'error', error: 'model crashed' }
		]);
		const [session] = listSessions(db);
		expect(getSession(db, session.id)?.messages[1]).toMatchObject({
			status: 'error',
			content: 'Par',
			error: 'model crashed'
		});
	});

	it('saves a stopped reply when the client cancels, and aborts Ollama', async () => {
		let release: () => void = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		chat.mockResolvedValue({
			abort,
			async *[Symbol.asyncIterator]() {
				yield { message: { content: 'Half' } };
				await gate;
				yield { message: { content: ' more' } };
			}
		});

		const response = await post({ message: 'Hi' });
		const reader = response.body?.getReader();
		await reader?.read(); // session
		await reader?.read(); // first content
		await reader?.cancel();
		release();
		await settle();
		await settle();

		expect(abort).toHaveBeenCalled();
		const [session] = listSessions(db);
		expect(session.running).toBe(false);
		expect(getSession(db, session.id)?.messages[1]).toMatchObject({
			status: 'stopped',
			content: 'Half'
		});
	});

	it('stops a reply from another view through stopSession', async () => {
		let release: () => void = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		chat.mockResolvedValue({
			abort: () => {
				abort();
				release();
			},
			async *[Symbol.asyncIterator]() {
				yield { message: { content: 'Partial' } };
				await gate;
				yield { message: { content: ' ignored' } };
			}
		});

		const response = await post({ message: 'Hi' });
		const reader = response.body?.getReader();
		await reader?.read(); // session
		await reader?.read(); // first content
		const [session] = listSessions(db);
		expect(stopSession(session.id)).toBe(true);
		while (!(await reader?.read())?.done) {
			// drain until the server closes the stream
		}
		await settle();

		expect(abort).toHaveBeenCalled();
		expect(stopSession(session.id)).toBe(false);
		expect(getSession(db, session.id)?.messages[1]).toMatchObject({
			status: 'stopped',
			content: 'Partial'
		});
	});

	it('keeps the message and records the failure when Ollama is unreachable', async () => {
		getOllamaStatus.mockResolvedValue({
			ok: false,
			host: '',
			defaultModel: 'test-model',
			models: []
		});
		const streamed = await events(await post({ message: 'Hi' }));
		await settle();

		expect(streamed.map((event) => event.type)).toEqual(['session', 'error']);
		expect(chat).not.toHaveBeenCalled();
		const [session] = listSessions(db);
		expect(getSession(db, session.id)?.messages.map((m) => m.status)).toEqual([
			'done',
			'error'
		]);
	});

	it('regenerates the last reply in place, from the same history', async () => {
		const session = createSession(db, 'Q1');
		appendMessage(db, session.id, {
			role: 'user',
			content: 'Q1',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'assistant',
			content: 'A1',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'user',
			content: 'Q2',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'assistant',
			content: '',
			status: 'error',
			error: 'boom'
		});
		chat.mockResolvedValue(
			ollamaStream([{ message: { content: 'A2' } }, { done: true }])
		);

		await events(await post({ regenerate: true, sessionId: session.id }));
		await settle();

		expect(chat).toHaveBeenCalledWith(
			expect.objectContaining({
				messages: [
					{ role: 'user', content: 'Q1' },
					{ role: 'assistant', content: 'A1' },
					{ role: 'user', content: 'Q2' }
				]
			})
		);
		expect(
			getSession(db, session.id)?.messages.map((m) => [
				m.role,
				m.content,
				m.status
			])
		).toEqual([
			['user', 'Q1', 'done'],
			['assistant', 'A1', 'done'],
			['user', 'Q2', 'done'],
			['assistant', 'A2', 'done']
		]);
	});

	it('refuses to regenerate when the session does not end in a reply', async () => {
		const session = createSession(db, 'Q1');
		appendMessage(db, session.id, {
			role: 'user',
			content: 'Q1',
			status: 'done'
		});
		const response = await post({ regenerate: true, sessionId: session.id });
		expect(response.status).toBe(409);
		expect(chat).not.toHaveBeenCalled();
	});

	it('ends a reply that goes silent, saving it as an error', async () => {
		idleMs = 30;
		let release: () => void = () => {};
		const gate = new Promise<void>((resolve) => {
			release = resolve;
		});
		chat.mockResolvedValue({
			abort: () => {
				abort();
				release();
			},
			async *[Symbol.asyncIterator]() {
				yield { message: { content: 'Start' } };
				await gate;
			}
		});

		const streamed = await events(await post({ message: 'Hi' }));
		await settle();

		expect(abort).toHaveBeenCalled();
		expect(streamed.at(-1)).toEqual({
			type: 'error',
			error: 'Ollama stopped responding.'
		});
		const [session] = listSessions(db);
		expect(session.running).toBe(false);
		expect(getSession(db, session.id)?.messages[1]).toMatchObject({
			status: 'error',
			content: 'Start',
			error: 'Ollama stopped responding.'
		});
	});

	it('leads the request with the character once it has been customized', async () => {
		chat.mockResolvedValue(ollamaStream([{ done: true }]));
		await events(await post({ message: 'Hi' }));
		expect(chat.mock.calls[0][0].messages).toEqual([
			{ role: 'user', content: 'Hi' }
		]);

		saveSettings(db, { name: 'Ada', traits: { length: 'low' } });
		chat.mockResolvedValue(ollamaStream([{ done: true }]));
		await events(await post({ message: 'Hello' }));
		expect(chat.mock.calls[1][0].messages).toEqual([
			{ role: 'system', content: 'Your name is Ada.\n\nKeep answers brief.' },
			{ role: 'user', content: 'Hello' }
		]);
	});

	it('refuses to send a full session, and says so with a code', async () => {
		const session = createSession(db, 'Q1');
		appendMessage(db, session.id, {
			role: 'user',
			content: 'Q1',
			status: 'done'
		});
		appendMessage(db, session.id, {
			role: 'assistant',
			content: 'A1',
			status: 'done',
			// 65,536 is the window in this test's config.
			stats: { model: 'm', promptTokens: 64000, evalTokens: 500 }
		});

		const response = await post({ message: 'One more', sessionId: session.id });
		expect(response.status).toBe(409);
		expect((await response.json()).code).toBe('session_full');
		expect(chat).not.toHaveBeenCalled();
		// Nothing was saved or dropped.
		expect(getSession(db, session.id)?.messages).toHaveLength(2);
	});

	it('after a compaction, sends the summary and only the messages after it', async () => {
		const session = createSession(db, 'Q1');
		const ids: string[] = [];
		for (const [role, content] of [
			['user', 'Q1'],
			['assistant', 'A1'],
			['user', 'Q2'],
			['assistant', 'A2']
		] as const) {
			ids.push(
				appendMessage(db, session.id, {
					role,
					content,
					status: 'done',
					stats:
						role === 'assistant'
							? { model: 'm', promptTokens: 64000, evalTokens: 500 }
							: undefined
				}).id
			);
		}
		saveCompaction(
			db,
			session.id,
			{ afterMessageId: ids[1], summary: 'They asked Q1.', messageCount: 2 },
			Date.now() + 1000
		);
		saveSettings(db, { name: 'Ada' });
		chat.mockResolvedValue(ollamaStream([{ done: true }]));

		const response = await post({ message: 'Q3', sessionId: session.id });
		expect(response.status).toBe(200);
		await events(response);

		expect(chat.mock.calls[0][0].messages).toEqual([
			{
				role: 'system',
				content:
					'Your name is Ada.\n\nSummary of the earlier part of this conversation, which you no longer have word for word:\nThey asked Q1.'
			},
			{ role: 'user', content: 'Q2' },
			{ role: 'assistant', content: 'A2' },
			{ role: 'user', content: 'Q3' }
		]);
		// Every message is still stored.
		expect(getSession(db, session.id)?.messages.map((m) => m.content)).toEqual([
			'Q1',
			'A1',
			'Q2',
			'A2',
			'Q3',
			''
		]);
	});

	it('returns 404 for a session that does not exist', async () => {
		const response = await post({
			message: 'Hi',
			sessionId: '3f2b8c1e-6a4d-4e2f-9b1a-7c5d3e8f0a12'
		});
		expect(response.status).toBe(404);
	});

	it('returns 409 while the session is still replying', async () => {
		const session = createSession(db, 'busy');
		markRunning(session.id, true);
		try {
			const response = await post({ message: 'Hi', sessionId: session.id });
			expect(response.status).toBe(409);
		} finally {
			markRunning(session.id, false);
		}
	});

	it('refuses to run when the configured model is not installed, saving nothing', async () => {
		getOllamaStatus.mockResolvedValue({
			ok: true,
			host: '',
			defaultModel: 'test-model',
			models: ['some-other-model']
		});
		const response = await post({ message: 'Hi' });
		expect(response.status).toBe(400);
		expect(chat).not.toHaveBeenCalled();
		expect(listSessions(db)).toEqual([]);
	});

	it('always runs the configured model, whatever the browser asks for', async () => {
		chat.mockResolvedValue(ollamaStream([{ done: true }]));
		await events(await post({ message: 'Hi', model: 'other-model' }));
		expect(chat).toHaveBeenCalledWith(
			expect.objectContaining({ model: 'test-model' })
		);
	});

	it('rejects a body over the size cap with 413', async () => {
		const huge = 'x'.repeat(2 * 1024 * 1024 + 1);
		const response = await post({ message: huge });
		expect(response.status).toBe(413);
		expect(chat).not.toHaveBeenCalled();
	});

	it('rejects invalid JSON and empty messages with 400 before calling Ollama', async () => {
		expect((await post('{nope')).status).toBe(400);
		expect((await post({ message: '  ' })).status).toBe(400);
		expect(chat).not.toHaveBeenCalled();
	});
});
