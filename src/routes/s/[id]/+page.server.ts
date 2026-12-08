import { error } from '@sveltejs/kit';
import { isSessionId } from '#lib/server/chat-validation';
import { getDatabase } from '#lib/server/db';
import { getSession } from '#lib/server/sessions';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = ({ params, depends }) => {
	depends('app:session');
	const session = isSessionId(params.id)
		? getSession(getDatabase(), params.id)
		: null;
	if (!session) {
		error(404, 'This session was deleted or never existed.');
	}
	return { session };
};
