import { getDatabase } from '#lib/server/db';
import { getOllamaStatus } from '#lib/server/ollama';
import { listSessions } from '#lib/server/sessions';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ depends }) => {
	depends('app:sessions');
	const status = await getOllamaStatus();
	return { status, sessions: listSessions(getDatabase()) };
};
