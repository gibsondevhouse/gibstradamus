import { getOllamaStatus } from '#lib/server/ollama';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async () => {
	const status = await getOllamaStatus();
	return {
		status
	};
};
