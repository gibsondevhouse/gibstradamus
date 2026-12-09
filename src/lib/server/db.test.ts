import { mkdtempSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { openDatabase } from './db';

let dir: string | undefined;

afterEach(() => {
	if (dir) rmSync(dir, { recursive: true, force: true });
	dir = undefined;
});

describe('openDatabase', () => {
	it('creates the database readable by its owner only', () => {
		dir = mkdtempSync(join(tmpdir(), 'gibstradamus-db-'));
		const path = join(dir, 'data', 'test.db');
		const db = openDatabase(path);
		db.exec("INSERT INTO sessions VALUES ('a', 't', 'first', 1, 1)");
		db.close();

		expect(statSync(path).mode & 0o777).toBe(0o600);
		expect(statSync(join(dir, 'data')).mode & 0o777).toBe(0o700);
	});

	it('runs every migration once and records the version', () => {
		const db = openDatabase(':memory:');
		const { user_version } = db.prepare('PRAGMA user_version').get() as {
			user_version: number;
		};
		expect(user_version).toBe(4);
		const triggers = db
			.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger'")
			.all()
			.map((row) => (row as { name: string }).name);
		expect(triggers).toContain('messages_ad');
	});
});
