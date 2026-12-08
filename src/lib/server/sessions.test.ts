import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { openDatabase } from './db';
import {
	appendMessage,
	createSession,
	deleteMessage,
	deleteSession,
	getSession,
	listSessions,
	markRunning,
	provisionalTitle,
	renameSession,
	searchSessions,
	setModelTitle,
	toFtsQuery
} from './sessions';

let db: DatabaseSync;

beforeEach(() => {
	db = openDatabase(':memory:');
});

describe('sessions', () => {
	it('creates a session titled from the first line of the first message', () => {
		const session = createSession(
			db,
			'\n  Plan a trip to Lisbon\nin May',
			1000
		);
		expect(session).toMatchObject({
			title: 'Plan a trip to Lisbon',
			titleSource: 'first',
			updatedAt: 1000,
			running: false
		});
		expect(provisionalTitle('x'.repeat(300))).toHaveLength(120);
	});

	it('saves messages in order and bumps the session to the top', () => {
		const older = createSession(db, 'older', 1000);
		const newer = createSession(db, 'newer', 2000);
		appendMessage(
			db,
			older.id,
			{ role: 'user', content: 'Q', status: 'done' },
			'u1',
			3000
		);
		appendMessage(
			db,
			older.id,
			{
				role: 'assistant',
				content: 'A',
				thinking: 'hmm',
				status: 'done',
				stats: { model: 'm', evalTokens: 4 }
			},
			'a1',
			3001
		);

		expect(listSessions(db).map((s) => s.id)).toEqual([older.id, newer.id]);
		const detail = getSession(db, older.id);
		expect(detail?.messages).toEqual([
			{
				id: 'u1',
				role: 'user',
				content: 'Q',
				thinking: undefined,
				status: 'done',
				error: undefined,
				stats: undefined,
				createdAt: 3000
			},
			{
				id: 'a1',
				role: 'assistant',
				content: 'A',
				thinking: 'hmm',
				status: 'done',
				error: undefined,
				stats: { model: 'm', evalTokens: 4 },
				createdAt: 3001
			}
		]);
	});

	it('keeps an owner rename over a later model title', () => {
		const session = createSession(db, 'first words');
		expect(setModelTitle(db, session.id, 'Model title')).toBe('Model title');
		expect(renameSession(db, session.id, 'Mine')).toBe(true);
		expect(setModelTitle(db, session.id, 'Another model title')).toBe('Mine');
		expect(getSession(db, session.id)?.titleSource).toBe('user');
	});

	it('deletes a session with its messages and search entries', () => {
		const session = createSession(db, 'pineapple pizza');
		appendMessage(db, session.id, {
			role: 'user',
			content: 'pineapple',
			status: 'done'
		});
		expect(deleteSession(db, session.id)).toBe(true);
		expect(getSession(db, session.id)).toBeNull();
		expect(searchSessions(db, 'pineapple')).toEqual([]);
		const { count } = db
			.prepare('SELECT COUNT(*) AS count FROM messages')
			.get() as {
			count: number;
		};
		expect(count).toBe(0);
		expect(deleteSession(db, session.id)).toBe(false);
	});

	it('reports sessions with a reply in progress', () => {
		const session = createSession(db, 'busy');
		markRunning(session.id, true);
		expect(listSessions(db)[0].running).toBe(true);
		markRunning(session.id, false);
		expect(listSessions(db)[0].running).toBe(false);
	});
});

describe('searchSessions', () => {
	it('finds titles first, then message text with a marked snippet', () => {
		const byTitle = createSession(db, 'Sourdough starter schedule', 1000);
		const byBody = createSession(db, 'Weekend baking', 2000);
		appendMessage(db, byBody.id, {
			role: 'assistant',
			content: 'Feed the sourdough twice a day before baking.',
			status: 'done'
		});

		const results = searchSessions(db, 'sourdough');
		expect(results.map((r) => r.id)).toEqual([byTitle.id, byBody.id]);
		expect(results[0].snippet).toBeUndefined();
		expect(results[1].snippet).toContain('\u0001sourdough\u0002');
	});

	it('matches word prefixes and needs every word', () => {
		const session = createSession(db, 'Kubernetes ingress notes');
		expect(searchSessions(db, 'kube ingr').map((r) => r.id)).toEqual([
			session.id
		]);
		expect(searchSessions(db, 'kube nothing')).toEqual([]);
	});

	it('treats FTS syntax in the query as plain words', () => {
		createSession(db, 'Quotes and stars');
		expect(() => searchSessions(db, '" OR * NEAR( -')).not.toThrow();
		expect(toFtsQuery('" OR *')).toBe('"or"*');
		expect(toFtsQuery('  ')).toBeNull();
	});

	it('forgets a deleted message', () => {
		const session = createSession(db, 'Baking');
		appendMessage(
			db,
			session.id,
			{ role: 'assistant', content: 'Use a banneton.', status: 'done' },
			'reply-1'
		);
		expect(searchSessions(db, 'banneton')).toHaveLength(1);
		expect(deleteMessage(db, 'reply-1')).toBe(true);
		expect(searchSessions(db, 'banneton')).toEqual([]);
		expect(deleteMessage(db, 'reply-1')).toBe(false);
	});

	it('follows renames', () => {
		const session = createSession(db, 'old name');
		renameSession(db, session.id, 'Tax return checklist');
		expect(searchSessions(db, 'tax').map((r) => r.id)).toEqual([session.id]);
		expect(searchSessions(db, 'old')).toEqual([]);
	});
});
