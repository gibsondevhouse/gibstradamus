import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import type {
	ChatMessage,
	ChatTurnStats,
	Compaction,
	SearchResult,
	SessionDetail,
	SessionSummary
} from '#lib/types';

export const MAX_TITLE_CHARS = 120;

/** Marks around a search match inside a snippet; never valid in user text. */
export const MATCH_OPEN = '\u0001';
export const MATCH_CLOSE = '\u0002';

/**
 * Sessions with a reply streaming right now, each with the function that
 * stops it, so the sidebar can show it and any view can end it.
 */
const running = new Map<string, () => void>();

export function markRunning(
	id: string,
	isRunning: boolean,
	stop: () => void = () => {}
): void {
	if (isRunning) running.set(id, stop);
	else running.delete(id);
}

export function isRunning(id: string): boolean {
	return running.has(id);
}

/** Stops a session's reply in progress; false when nothing was running. */
export function stopSession(id: string): boolean {
	const stop = running.get(id);
	if (!stop) return false;
	stop();
	return true;
}

/** A first-line title from the user's opening message, until the model names it. */
export function provisionalTitle(message: string): string {
	const line =
		message
			.split('\n')
			.map((part) => part.trim())
			.find(Boolean) ?? 'New session';
	return clampTitle(line);
}

export function clampTitle(title: string): string {
	const single = title.replace(/\s+/g, ' ').trim();
	return single.length > MAX_TITLE_CHARS
		? `${single.slice(0, MAX_TITLE_CHARS - 1).trimEnd()}…`
		: single;
}

interface SessionRow {
	id: string;
	title: string;
	title_source: 'first' | 'model' | 'user';
	created_at: number;
	updated_at: number;
}

interface MessageRow {
	id: string;
	role: 'user' | 'assistant';
	content: string;
	thinking: string | null;
	status: 'done' | 'stopped' | 'error';
	error: string | null;
	stats: string | null;
	created_at: number;
}

function toSummary(row: SessionRow): SessionSummary {
	return {
		id: row.id,
		title: row.title,
		titleSource: row.title_source,
		updatedAt: row.updated_at,
		running: running.has(row.id)
	};
}

function toMessage(row: MessageRow): ChatMessage {
	return {
		id: row.id,
		role: row.role,
		content: row.content,
		thinking: row.thinking ?? undefined,
		status: row.status,
		error: row.error ?? undefined,
		stats: row.stats ? (JSON.parse(row.stats) as ChatTurnStats) : undefined,
		createdAt: row.created_at
	};
}

export function createSession(
	db: DatabaseSync,
	firstMessage: string,
	now = Date.now()
): SessionSummary {
	const row: SessionRow = {
		id: randomUUID(),
		title: provisionalTitle(firstMessage),
		title_source: 'first',
		created_at: now,
		updated_at: now
	};
	db.prepare(
		'INSERT INTO sessions (id, title, title_source, created_at, updated_at) VALUES (?, ?, ?, ?, ?)'
	).run(row.id, row.title, row.title_source, row.created_at, row.updated_at);
	return toSummary(row);
}

export function listSessions(db: DatabaseSync, limit = 500): SessionSummary[] {
	const rows = db
		.prepare(
			'SELECT id, title, title_source, created_at, updated_at FROM sessions ORDER BY updated_at DESC LIMIT ?'
		)
		.all(limit) as unknown as SessionRow[];
	return rows.map(toSummary);
}

export function getSession(db: DatabaseSync, id: string): SessionDetail | null {
	const row = db
		.prepare(
			'SELECT id, title, title_source, created_at, updated_at FROM sessions WHERE id = ?'
		)
		.get(id) as unknown as SessionRow | undefined;
	if (!row) return null;
	const messages = db
		.prepare(
			'SELECT id, role, content, thinking, status, error, stats, created_at FROM messages WHERE session_id = ? ORDER BY seq'
		)
		.all(id) as unknown as MessageRow[];
	return {
		...toSummary(row),
		messages: messages.map(toMessage),
		compaction: getCompaction(db, id)
	};
}

export interface NewMessage {
	role: 'user' | 'assistant';
	content: string;
	thinking?: string;
	status: 'done' | 'stopped' | 'error';
	error?: string;
	stats?: ChatTurnStats;
}

export function appendMessage(
	db: DatabaseSync,
	sessionId: string,
	message: NewMessage,
	id: string = randomUUID(),
	now = Date.now()
): ChatMessage {
	const { next } = db
		.prepare(
			'SELECT COALESCE(MAX(seq), 0) + 1 AS next FROM messages WHERE session_id = ?'
		)
		.get(sessionId) as { next: number };
	db.prepare(
		`INSERT INTO messages (id, session_id, seq, role, content, thinking, status, error, stats, created_at)
		 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
	).run(
		id,
		sessionId,
		next,
		message.role,
		message.content,
		message.thinking || null,
		message.status,
		message.error ?? null,
		message.stats ? JSON.stringify(message.stats) : null,
		now
	);
	db.prepare('UPDATE sessions SET updated_at = ? WHERE id = ?').run(
		now,
		sessionId
	);
	return {
		id,
		role: message.role,
		content: message.content,
		thinking: message.thinking,
		status: message.status,
		error: message.error,
		stats: message.stats,
		createdAt: now
	};
}

/** The latest compaction for a session, or null. */
export function getCompaction(
	db: DatabaseSync,
	sessionId: string
): Compaction | null {
	const row = db
		.prepare(
			'SELECT after_message_id, summary, message_count, created_at FROM compactions WHERE session_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 1'
		)
		.get(sessionId) as
		| {
				after_message_id: string;
				summary: string;
				message_count: number;
				created_at: number;
		  }
		| undefined;
	if (!row) return null;
	return {
		afterMessageId: row.after_message_id,
		summary: row.summary,
		messageCount: row.message_count,
		createdAt: row.created_at
	};
}

export function saveCompaction(
	db: DatabaseSync,
	sessionId: string,
	compaction: Omit<Compaction, 'createdAt'>,
	now = Date.now()
): Compaction {
	db.prepare(
		'INSERT INTO compactions (id, session_id, after_message_id, summary, message_count, created_at) VALUES (?, ?, ?, ?, ?, ?)'
	).run(
		randomUUID(),
		sessionId,
		compaction.afterMessageId,
		compaction.summary,
		compaction.messageCount,
		now
	);
	return { ...compaction, createdAt: now };
}

/** Removes one message, as when a reply is regenerated. */
export function deleteMessage(db: DatabaseSync, id: string): boolean {
	const result = db.prepare('DELETE FROM messages WHERE id = ?').run(id);
	return Number(result.changes) > 0;
}

/** Returns false when the session does not exist. */
export function renameSession(
	db: DatabaseSync,
	id: string,
	title: string
): boolean {
	const result = db
		.prepare(
			"UPDATE sessions SET title = ?, title_source = 'user' WHERE id = ?"
		)
		.run(clampTitle(title), id);
	return Number(result.changes) > 0;
}

/**
 * Stores a model-written title, unless the owner renamed the session first.
 * Returns the title now in effect, or null if the session is gone.
 */
export function setModelTitle(
	db: DatabaseSync,
	id: string,
	title: string
): string | null {
	db.prepare(
		"UPDATE sessions SET title = ?, title_source = 'model' WHERE id = ? AND title_source = 'first'"
	).run(clampTitle(title), id);
	const row = db.prepare('SELECT title FROM sessions WHERE id = ?').get(id) as
		| { title: string }
		| undefined;
	return row?.title ?? null;
}

export function deleteSession(db: DatabaseSync, id: string): boolean {
	const result = db.prepare('DELETE FROM sessions WHERE id = ?').run(id);
	running.delete(id);
	return Number(result.changes) > 0;
}

/**
 * Turns free text into an FTS5 query: every word must match, each as a
 * prefix. Quoting each word keeps FTS5 syntax (AND, NEAR, *, ") inert.
 */
export function toFtsQuery(input: string): string | null {
	const words = input
		.toLowerCase()
		.split(/[^\p{L}\p{N}]+/u)
		.filter(Boolean)
		.slice(0, 12);
	if (words.length === 0) return null;
	return words.map((word) => `"${word}"*`).join(' ');
}

interface SearchRow {
	session_id: string;
	title: string;
	updated_at: number;
	kind: 'title' | 'message';
	snip: string;
}

export function searchSessions(
	db: DatabaseSync,
	input: string,
	limit = 50
): SearchResult[] {
	const query = toFtsQuery(input);
	if (!query) return [];
	const rows = db
		.prepare(
			`SELECT search.session_id AS session_id, sessions.title AS title, sessions.updated_at AS updated_at,
			        search.kind AS kind,
			        snippet(search, 3, '${MATCH_OPEN}', '${MATCH_CLOSE}', '…', 12) AS snip
			 FROM search JOIN sessions ON sessions.id = search.session_id
			 WHERE search MATCH ?
			 ORDER BY bm25(search)
			 LIMIT 400`
		)
		.all(query) as unknown as SearchRow[];

	// One result per session: a title match wins and needs no snippet;
	// otherwise the best-ranked message match supplies the passage.
	const bySession = new Map<string, SearchResult>();
	for (const row of rows) {
		const existing = bySession.get(row.session_id);
		if (row.kind === 'title') {
			bySession.set(row.session_id, {
				id: row.session_id,
				title: row.title,
				updatedAt: row.updated_at,
				snippet: undefined
			});
		} else if (!existing) {
			bySession.set(row.session_id, {
				id: row.session_id,
				title: row.title,
				updatedAt: row.updated_at,
				snippet: row.snip
			});
		}
	}

	const titleHits = [...bySession.values()].filter((r) => !r.snippet);
	const contentHits = [...bySession.values()].filter((r) => r.snippet);
	return [...titleHits, ...contentHits].slice(0, limit);
}
