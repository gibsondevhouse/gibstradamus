import { getDatabase } from '#lib/server/db';
import { getOllamaStatus } from '#lib/server/ollama';
import { listSessions } from '#lib/server/sessions';
import { getSettings } from '#lib/server/settings';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ depends }) => {
	depends('app:sessions');
	depends('app:settings');
	const status = await getOllamaStatus();
	const db = getDatabase();
	return { status, sessions: listSessions(db), settings: getSettings(db) };
};
