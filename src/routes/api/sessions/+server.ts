import { json } from '@sveltejs/kit';
import { getDatabase } from '#lib/server/db';
import { listSessions, searchSessions } from '#lib/server/sessions';
import type { RequestHandler } from './$types';

const MAX_QUERY_CHARS = 500;

/** GET /api/sessions lists sessions; with ?q= it searches titles and messages. */
export const GET: RequestHandler = ({ url }) => {
	const db = getDatabase();
	const q = url.searchParams.get('q');
	if (q === null) {
		return json({ sessions: listSessions(db) });
	}
	if (q.length > MAX_QUERY_CHARS) {
		return json(
			{ error: 'Search is limited to 500 characters.' },
			{ status: 400 }
		);
	}
	return json({ results: searchSessions(db, q) });
};
