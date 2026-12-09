import type { DatabaseSync } from 'node:sqlite';
import {
	DEFAULT_SETTINGS,
	TRAIT_LEVELS,
	TRAIT_NAMES
} from '#lib/chat/instructions';
import type { Settings, TraitLevel } from '#lib/types';

const KEY = 'character';

export const MAX_NAME_CHARS = 40;
export const MAX_GREETING_CHARS = 120;
export const MAX_PERSONALITY_CHARS = 4000;
export const MAX_ABOUT_CHARS = 8000;

export function getSettings(db: DatabaseSync): Settings {
	const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(KEY) as
		| { value: string }
		| undefined;
	if (!row) return structuredClone(DEFAULT_SETTINGS);
	try {
		const saved = JSON.parse(row.value) as Partial<Settings>;
		// Defaults fill anything a newer version added since this was saved.
		return {
			...DEFAULT_SETTINGS,
			...saved,
			traits: { ...DEFAULT_SETTINGS.traits, ...saved.traits }
		};
	} catch {
		return structuredClone(DEFAULT_SETTINGS);
	}
}

export function saveSettings(db: DatabaseSync, patch: SettingsPatch): Settings {
	const current = getSettings(db);
	const next: Settings = {
		...current,
		...patch,
		traits: { ...current.traits, ...patch.traits }
	};
	db.prepare(
		'INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value'
	).run(KEY, JSON.stringify(next));
	return next;
}

export type SettingsPatch = Partial<Omit<Settings, 'traits'>> & {
	traits?: Partial<Settings['traits']>;
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function text(value: unknown, label: string, max: number): Result<string> {
	if (typeof value !== 'string') {
		return { ok: false, error: `${label} must be text.` };
	}
	if (value.length > max) {
		return {
			ok: false,
			error: `${label} is limited to ${max.toLocaleString('en-US')} characters.`
		};
	}
	return { ok: true, data: value };
}

/** Accepts any subset of the settings; unknown keys are refused. */
export function validateSettingsPatch(body: unknown): Result<SettingsPatch> {
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		return { ok: false, error: 'Request body must be a JSON object.' };
	}
	const raw = body as Record<string, unknown>;
	const patch: SettingsPatch = {};

	for (const key of Object.keys(raw)) {
		switch (key) {
			case 'name': {
				const result = text(raw.name, 'The name', MAX_NAME_CHARS);
				if (!result.ok) return result;
				if (result.data.trim().length === 0) {
					return { ok: false, error: 'The name cannot be empty.' };
				}
				patch.name = result.data.replace(/\s+/g, ' ').trim();
				break;
			}
			case 'greeting': {
				const result = text(raw.greeting, 'The greeting', MAX_GREETING_CHARS);
				if (!result.ok) return result;
				patch.greeting = result.data.replace(/\s+/g, ' ').trim();
				break;
			}
			case 'personality': {
				const result = text(
					raw.personality,
					'The personality',
					MAX_PERSONALITY_CHARS
				);
				if (!result.ok) return result;
				patch.personality = result.data;
				break;
			}
			case 'about': {
				const result = text(raw.about, 'The notes', MAX_ABOUT_CHARS);
				if (!result.ok) return result;
				patch.about = result.data;
				break;
			}
			case 'traits': {
				const traits = raw.traits;
				if (!traits || typeof traits !== 'object' || Array.isArray(traits)) {
					return { ok: false, error: 'traits must be an object.' };
				}
				patch.traits = {};
				for (const [trait, level] of Object.entries(traits)) {
					if (!(TRAIT_NAMES as string[]).includes(trait)) {
						return { ok: false, error: `Unknown trait "${trait}".` };
					}
					if (!(TRAIT_LEVELS as unknown[]).includes(level)) {
						return { ok: false, error: `${trait} must be low, mid or high.` };
					}
					patch.traits[trait as keyof Settings['traits']] = level as TraitLevel;
				}
				break;
			}
			case 'whenFull': {
				if (raw.whenFull !== 'ask' && raw.whenFull !== 'compact') {
					return { ok: false, error: 'whenFull must be ask or compact.' };
				}
				patch.whenFull = raw.whenFull;
				break;
			}
			default:
				return { ok: false, error: `Unknown setting "${key}".` };
		}
	}
	return { ok: true, data: patch };
}
