import { json } from '@sveltejs/kit';
import {
	isSessionId,
	readSmallJson,
	validateRename
} from '#lib/server/chat-validation';
import { getDatabase } from '#lib/server/db';
import { deleteSession, renameSession } from '#lib/server/sessions';
import type { RequestHandler } from './$types';

const notFound = () =>
	json({ error: 'That session no longer exists.' }, { status: 404 });

/** PATCH renames a session. */
export const PATCH: RequestHandler = async ({ params, request }) => {
	if (!isSessionId(params.id)) return notFound();
	const body = await readSmallJson(request);
	if (body === null) {
		return json(
			{ error: 'Invalid or oversized request body.' },
			{ status: 400 }
		);
	}
	const validated = validateRename(body);
	if (!validated.ok) {
		return json({ error: validated.error }, { status: 400 });
	}
	if (!renameSession(getDatabase(), params.id, validated.data.title)) {
		return notFound();
	}
	return json({ ok: true });
};

/** DELETE removes a session and every message in it. */
export const DELETE: RequestHandler = ({ params }) => {
	if (!isSessionId(params.id)) return notFound();
	if (!deleteSession(getDatabase(), params.id)) return notFound();
	return new Response(null, { status: 204 });
};
