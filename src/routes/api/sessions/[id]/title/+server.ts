import { json } from '@sveltejs/kit';
import { isSessionId, readSmallJson } from '#lib/server/chat-validation';
import { getDatabase } from '#lib/server/db';
import {
	createOllamaClient,
	getOllamaConfig,
	getOllamaStatus
} from '#lib/server/ollama';
import { getSession, setModelTitle } from '#lib/server/sessions';
import { buildTitlePrompt, cleanTitle } from '#lib/server/titles';
import type { RequestHandler } from './$types';

/**
 * POST asks the local model to name the session from its first turn. It only
 * replaces the provisional first-message title, never one the owner chose.
 */
export const POST: RequestHandler = async ({ params, request }) => {
	if (!isSessionId(params.id)) {
		return json({ error: 'That session no longer exists.' }, { status: 404 });
	}
	const db = getDatabase();
	const session = getSession(db, params.id);
	if (!session) {
		return json({ error: 'That session no longer exists.' }, { status: 404 });
	}
	if (session.titleSource !== 'first') {
		return json({ title: session.title });
	}

	const prompt = buildTitlePrompt(session.messages);
	if (!prompt) {
		return json({ title: session.title });
	}

	const body = (await readSmallJson(request)) as { model?: unknown } | null;
	const model = body?.model;
	const { host, defaultModel, numCtx } = getOllamaConfig();
	const status = await getOllamaStatus();
	const chosen =
		typeof model === 'string' && status.models.includes(model)
			? model
			: defaultModel;
	if (!status.ok || !status.models.includes(chosen)) {
		return json({ title: session.title });
	}

	try {
		const response = await createOllamaClient(host).chat({
			model: chosen,
			messages: prompt,
			stream: false,
			think: false,
			// The same num_ctx as chat: a different window makes Ollama reload
			// the model, once for the title and again for the next reply.
			options: { num_ctx: numCtx, num_predict: 32, temperature: 0.2 }
		});
		const title = cleanTitle(response.message?.content ?? '');
		if (!title) {
			return json({ title: session.title });
		}
		return json({ title: setModelTitle(db, session.id, title) ?? title });
	} catch {
		// Naming is best effort: the first-message title stays.
		return json({ title: session.title });
	}
};
