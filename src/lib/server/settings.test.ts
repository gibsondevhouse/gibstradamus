import type { DatabaseSync } from 'node:sqlite';
import { beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS } from '#lib/chat/instructions';
import { openDatabase } from './db';
import {
	getSettings,
	MAX_ABOUT_CHARS,
	MAX_NAME_CHARS,
	saveSettings,
	validateSettingsPatch
} from './settings';

let db: DatabaseSync;
beforeEach(() => {
	db = openDatabase(':memory:');
});

describe('settings storage', () => {
	it('starts from the defaults', () => {
		expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
	});

	it('saves a partial change and keeps the rest', () => {
		saveSettings(db, { name: 'Ada', traits: { warmth: 'high' } });
		saveSettings(db, { about: 'I write Rust.' });
		expect(getSettings(db)).toEqual({
			...DEFAULT_SETTINGS,
			name: 'Ada',
			about: 'I write Rust.',
			traits: { ...DEFAULT_SETTINGS.traits, warmth: 'high' }
		});
	});

	it('falls back to the defaults if the saved value is unreadable', () => {
		db.prepare("INSERT INTO settings VALUES ('character', 'not json')").run();
		expect(getSettings(db)).toEqual(DEFAULT_SETTINGS);
	});
});

describe('validateSettingsPatch', () => {
	it('accepts and tidies valid fields', () => {
		expect(
			validateSettingsPatch({
				name: '  Ada   Lovelace ',
				greeting: ' Hello. ',
				traits: { length: 'low' },
				whenFull: 'compact'
			})
		).toEqual({
			ok: true,
			data: {
				name: 'Ada Lovelace',
				greeting: 'Hello.',
				traits: { length: 'low' },
				whenFull: 'compact'
			}
		});
	});

	it('refuses an empty name, long text, unknown keys and bad choices', () => {
		for (const body of [
			{ name: '   ' },
			{ name: 'x'.repeat(MAX_NAME_CHARS + 1) },
			{ about: 'x'.repeat(MAX_ABOUT_CHARS + 1) },
			{ personality: 42 },
			{ traits: { warmth: 'extreme' } },
			{ traits: { charm: 'high' } },
			{ whenFull: 'forget' },
			{ model: 'other' },
			[],
			null
		]) {
			expect(validateSettingsPatch(body).ok, JSON.stringify(body)).toBe(false);
		}
	});
});
