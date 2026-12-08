import { json } from '@sveltejs/kit';
import { getOllamaStatus } from '#lib/server/ollama';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const status = await getOllamaStatus();
	return json(status, { status: status.ok ? 200 : 503 });
};
