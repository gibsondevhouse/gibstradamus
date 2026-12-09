import { json } from '@sveltejs/kit';
import {
	buildSummaryPrompt,
	messagesAfter,
	pickCut
} from '#lib/chat/compaction';
import { isSessionId } from '#lib/server/chat-validation';
import { getDatabase } from '#lib/server/db';
import {
	createOllamaClient,
	getOllamaConfig,
	getOllamaStatus
} from '#lib/server/ollama';
import {
	getSession,
	isRunning,
	markRunning,
	saveCompaction
} from '#lib/server/sessions';
import type { RequestHandler } from './$types';

/**
 * POST compacts a session: the model summarizes everything before the last
 * two exchanges, and later requests send that summary in place of those
 * messages. Nothing is deleted, and a failure changes nothing.
 */
export const POST: RequestHandler = async ({ params }) => {
	if (!isSessionId(params.id)) {
		return json({ error: 'That session no longer exists.' }, { status: 404 });
	}
	const db = getDatabase();
	const session = getSession(db, params.id);
	if (!session) {
		return json({ error: 'That session no longer exists.' }, { status: 404 });
	}
	if (isRunning(session.id)) {
		return json(
			{ error: 'This session is busy. Wait for it to finish.' },
			{ status: 409 }
		);
	}

	// Only what the model still receives in full can be compacted further.
	const live = messagesAfter(session.messages, session.compaction);
	const cut = pickCut(live);
	if (cut === 0) {
		return json(
			{
				error:
					'There is not enough here to compact: the last two exchanges are always kept. Start a new session instead.'
			},
			{ status: 409 }
		);
	}
	const toSummarize = live.slice(0, cut);

	const { host, defaultModel, numCtx } = getOllamaConfig();
	const status = await getOllamaStatus();
	if (!status.ok || !status.models.includes(defaultModel)) {
		return json(
			{
				error: 'Ollama is not reachable, so this session cannot be compacted.'
			},
			{ status: 502 }
		);
	}

	markRunning(session.id, true);
	try {
		const response = await createOllamaClient(host).chat({
			model: defaultModel,
			messages: buildSummaryPrompt(toSummarize, session.compaction?.summary),
			stream: false,
			think: false,
			options: { num_ctx: numCtx, temperature: 0.2 }
		});
		const summary = (response.message?.content ?? '').trim();
		if (!summary) {
			return json(
				{ error: 'The model returned an empty summary. Nothing was changed.' },
				{ status: 502 }
			);
		}
		const compaction = saveCompaction(db, session.id, {
			afterMessageId: toSummarize[toSummarize.length - 1].id,
			summary,
			messageCount: (session.compaction?.messageCount ?? 0) + toSummarize.length
		});
		return json({ compaction });
	} catch (error) {
		console.warn(
			JSON.stringify({
				event: 'compaction_failed',
				session: session.id,
				reason: error instanceof Error ? error.message : 'unknown'
			})
		);
		return json(
			{ error: 'The summary could not be written. Nothing was changed.' },
			{ status: 502 }
		);
	} finally {
		markRunning(session.id, false);
	}
};
