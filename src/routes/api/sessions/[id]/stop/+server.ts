import { json } from '@sveltejs/kit';
import { isSessionId } from '#lib/server/chat-validation';
import { stopSession } from '#lib/server/sessions';
import type { RequestHandler } from './$types';

/**
 * POST stops a reply that is still streaming, whichever view started it. The
 * reply is saved as stopped with the text it had reached.
 */
export const POST: RequestHandler = ({ params }) => {
	if (!isSessionId(params.id)) {
		return json({ error: 'That session no longer exists.' }, { status: 404 });
	}
	return json({ stopped: stopSession(params.id) });
};
