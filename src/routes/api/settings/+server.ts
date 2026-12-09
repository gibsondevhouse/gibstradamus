import { json } from '@sveltejs/kit';
import { readSmallJson } from '#lib/server/chat-validation';
import { getDatabase } from '#lib/server/db';
import {
	getSettings,
	saveSettings,
	validateSettingsPatch
} from '#lib/server/settings';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = () => {
	return json({ settings: getSettings(getDatabase()) });
};

/** PATCH changes any subset of the settings and returns them all. */
export const PATCH: RequestHandler = async ({ request }) => {
	const body = await readSmallJson(request);
	if (body === null) {
		return json(
			{ error: 'Invalid or oversized request body.' },
			{ status: 400 }
		);
	}
	const validated = validateSettingsPatch(body);
	if (!validated.ok) {
		return json({ error: validated.error }, { status: 400 });
	}
	return json({ settings: saveSettings(getDatabase(), validated.data) });
};
