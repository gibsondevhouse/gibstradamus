import { chmodSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DEFAULT_DB_PATH = '.data/gibstradamus.db';

/**
 * Each entry upgrades the schema by one version; PRAGMA user_version records
 * how many have run. Append new steps, never edit a shipped one.
 */
const MIGRATIONS: string[] = [
	`
	CREATE TABLE sessions (
		id TEXT PRIMARY KEY,
		title TEXT NOT NULL,
		title_source TEXT NOT NULL CHECK (title_source IN ('first', 'model', 'user')),
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	);

	CREATE TABLE messages (
		id TEXT PRIMARY KEY,
		session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
		seq INTEGER NOT NULL,
		role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
		content TEXT NOT NULL,
		thinking TEXT,
		status TEXT NOT NULL CHECK (status IN ('done', 'stopped', 'error')),
		error TEXT,
		stats TEXT,
		created_at INTEGER NOT NULL
	);
	CREATE INDEX messages_by_session ON messages(session_id, seq);
	CREATE INDEX sessions_by_updated ON sessions(updated_at DESC);

	-- Full-text index over titles and message text, kept in step by triggers.
	CREATE VIRTUAL TABLE search USING fts5(
		session_id UNINDEXED,
		ref UNINDEXED,
		kind UNINDEXED,
		body,
		tokenize = 'porter unicode61'
	);

	CREATE TRIGGER sessions_ai AFTER INSERT ON sessions BEGIN
		INSERT INTO search (session_id, ref, kind, body) VALUES (new.id, new.id, 'title', new.title);
	END;
	CREATE TRIGGER sessions_au AFTER UPDATE OF title ON sessions BEGIN
		UPDATE search SET body = new.title WHERE ref = new.id AND kind = 'title';
	END;
	CREATE TRIGGER sessions_ad AFTER DELETE ON sessions BEGIN
		DELETE FROM search WHERE session_id = old.id;
	END;
	CREATE TRIGGER messages_ai AFTER INSERT ON messages WHEN new.content <> '' BEGIN
		INSERT INTO search (session_id, ref, kind, body) VALUES (new.session_id, new.id, 'message', new.content);
	END;
	`,
	`
	-- Regenerating a reply deletes the old one; keep search in step.
	CREATE TRIGGER messages_ad AFTER DELETE ON messages BEGIN
		DELETE FROM search WHERE ref = old.id AND kind = 'message';
	END;
	`,
	`
	-- The character's settings: one JSON document under one key.
	CREATE TABLE settings (
		key TEXT PRIMARY KEY,
		value TEXT NOT NULL
	);
	`,
	`
	-- A summary that stands in for the start of a session once it is full.
	-- Messages are never deleted by compaction; this only records the cut.
	CREATE TABLE compactions (
		id TEXT PRIMARY KEY,
		session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
		after_message_id TEXT NOT NULL,
		summary TEXT NOT NULL,
		message_count INTEGER NOT NULL,
		created_at INTEGER NOT NULL
	);
	CREATE INDEX compactions_by_session ON compactions(session_id, created_at);
	`
];

export function openDatabase(path: string): DatabaseSync {
	if (path !== ':memory:') {
		// Every conversation is stored here in plain text: owner-only access.
		mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
	}
	const db = new DatabaseSync(path);
	db.exec('PRAGMA foreign_keys = ON;');
	if (path !== ':memory:') {
		db.exec('PRAGMA journal_mode = WAL;');
	}
	migrate(db);
	if (path !== ':memory:') {
		for (const file of [path, `${path}-wal`, `${path}-shm`]) {
			try {
				chmodSync(file, 0o600);
			} catch {
				// The WAL files appear on first write; SQLite gives them the
				// database's own mode, so a missing one here is fine.
			}
		}
	}
	return db;
}

function migrate(db: DatabaseSync): void {
	const row = db.prepare('PRAGMA user_version').get() as {
		user_version: number;
	};
	for (let version = row.user_version; version < MIGRATIONS.length; version++) {
		db.exec('BEGIN');
		try {
			db.exec(MIGRATIONS[version]);
			db.exec(`PRAGMA user_version = ${version + 1}`);
			db.exec('COMMIT');
		} catch (error) {
			db.exec('ROLLBACK');
			throw error;
		}
	}
}

let shared: DatabaseSync | null = null;

/** The app's database, opened on first use at GIBSTRADAMUS_DB or .data/. */
export function getDatabase(): DatabaseSync {
	if (!shared) {
		shared = openDatabase(
			process.env.GIBSTRADAMUS_DB?.trim() || DEFAULT_DB_PATH
		);
	}
	return shared;
}
