import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { openDatabase } from '#lib/server/db';
import { appendMessage, createSession, getSession } from '#lib/server/sessions';

let db: DatabaseSync;
const chat = vi.fn();

vi.mock('#lib/server/db', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/server/db')>();
	return { ...actual, getDatabase: () => db };
});

vi.mock('#lib/server/ollama', () => ({
	getOllamaConfig: () => ({
		host: 'h',
		defaultModel: 'test-model',
		numCtx: 4096
	}),
	createOllamaClient: () => ({ chat }),
	getOllamaStatus: async () => ({
		ok: true,
		host: 'h',
		defaultModel: 'test-model',
		models: ['test-model']
	})
}));

const list = await import('./+server');
const one = await import('./[id]/+server');
const title = await import('./[id]/title/+server');

// biome-ignore lint/suspicious/noExplicitAny: minimal RequestEvent for handlers
const event = (init: Record<string, unknown>) => init as any;
const MISSING = '3f2b8c1e-6a4d-4e2f-9b1a-7c5d3e8f0a12';

beforeEach(() => {
	db = openDatabase(':memory:');
	chat.mockReset();
});

function withTurn(firstMessage: string, reply: string) {
	const session = createSession(db, firstMessage);
	appendMessage(db, session.id, {
		role: 'user',
		content: firstMessage,
		status: 'done'
	});
	appendMessage(db, session.id, {
		role: 'assistant',
		content: reply,
		status: 'done'
	});
	return session;
}

describe('GET /api/sessions', () => {
	it('lists sessions, newest first', async () => {
		const a = createSession(db, 'first', 1);
		const b = createSession(db, 'second', 2);
		const response = await list.GET(
			event({ url: new URL('http://x/api/sessions') })
		);
		const body = await response.json();
		expect(body.sessions.map((s: { id: string }) => s.id)).toEqual([
			b.id,
			a.id
		]);
	});

	it('searches with ?q= and caps the query length', async () => {
		withTurn('Bread', 'Use a banneton for shape.');
		const found = await list.GET(
			event({ url: new URL('http://x/api/sessions?q=banneton') })
		);
		expect((await found.json()).results).toHaveLength(1);
		const tooLong = await list.GET(
			event({ url: new URL(`http://x/api/sessions?q=${'a'.repeat(501)}`) })
		);
		expect(tooLong.status).toBe(400);
	});
});

describe('PATCH and DELETE /api/sessions/[id]', () => {
	const patch = (id: string, body: unknown) =>
		one.PATCH(
			event({
				params: { id },
				request: new Request('http://x', {
					method: 'PATCH',
					body: JSON.stringify(body)
				})
			})
		);

	it('renames a session', async () => {
		const session = createSession(db, 'old');
		expect((await patch(session.id, { title: ' New name ' })).status).toBe(200);
		expect(getSession(db, session.id)).toMatchObject({
			title: 'New name',
			titleSource: 'user'
		});
	});

	it('rejects empty names and unknown or malformed ids', async () => {
		const session = createSession(db, 'old');
		expect((await patch(session.id, { title: '' })).status).toBe(400);
		expect((await patch(MISSING, { title: 'x' })).status).toBe(404);
		expect((await patch('not-an-id', { title: 'x' })).status).toBe(404);
		expect(
			(await patch(session.id, { title: 'x'.repeat(20_000) })).status
		).toBe(400);
	});

	it('deletes a session, then reports it gone', async () => {
		const session = createSession(db, 'bye');
		const remove = () => one.DELETE(event({ params: { id: session.id } }));
		expect((await remove()).status).toBe(204);
		expect(getSession(db, session.id)).toBeNull();
		expect((await remove()).status).toBe(404);
	});
});

describe('POST /api/sessions/[id]/title', () => {
	const ask = (id: string) =>
		title.POST(
			event({
				params: { id },
				request: new Request('http://x', { method: 'POST', body: '{}' })
			})
		);

	it('stores the model title, with the chat context window', async () => {
		const session = withTurn(
			'how do i proof dough',
			'Let it rise somewhere warm.'
		);
		chat.mockResolvedValue({ message: { content: '"Proofing bread dough."' } });
		const body = await (await ask(session.id)).json();
		expect(body.title).toBe('Proofing bread dough');
		expect(getSession(db, session.id)?.titleSource).toBe('model');
		expect(chat).toHaveBeenCalledWith(
			expect.objectContaining({
				stream: false,
				think: false,
				options: expect.objectContaining({ num_ctx: 4096 })
			})
		);
	});

	it('never replaces a name the owner chose', async () => {
		const session = withTurn('q', 'a');
		db.prepare(
			"UPDATE sessions SET title = 'Mine', title_source = 'user' WHERE id = ?"
		).run(session.id);
		const body = await (await ask(session.id)).json();
		expect(body.title).toBe('Mine');
		expect(chat).not.toHaveBeenCalled();
	});

	it('keeps the first-message title when the model fails', async () => {
		const session = withTurn('Plan a picnic', 'Bring a blanket.');
		chat.mockRejectedValue(new Error('down'));
		const body = await (await ask(session.id)).json();
		expect(body.title).toBe('Plan a picnic');
		expect(getSession(db, session.id)?.titleSource).toBe('first');
	});
});
