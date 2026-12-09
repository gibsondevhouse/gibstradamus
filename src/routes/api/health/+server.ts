import { json } from '@sveltejs/kit';
import { getLoadedContext, getOllamaStatus } from '#lib/server/ollama';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async () => {
	const [status, loadedContext] = await Promise.all([
		getOllamaStatus(),
		getLoadedContext()
	]);
	return json({ ...status, loadedContext }, { status: status.ok ? 200 : 503 });
};
