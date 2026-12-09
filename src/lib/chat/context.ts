import { messagesAfter } from '#lib/chat/compaction';
import { estimateTokens } from '#lib/chat/instructions';
import type { ChatMessage, Compaction } from '#lib/types';

export interface ContextUsage {
	/** Tokens the session occupied after its latest reply. */
	used: number;
	/** The model's context window, in tokens. */
	window: number;
	/** Share of the window in use, 0 to 100. */
	percent: number;
	/** The percent as shown: "0%", "<1%", "38%". */
	label: string;
	level: 'ok' | 'high' | 'full';
}

/**
 * How full the context window is, from the latest reply's token counts: what
 * was sent to the model plus what it wrote back. A session with no finished
 * reply has used nothing yet. Right after a compaction, before the next
 * reply, it is an estimate.
 */
export function contextUsage(
	messages: ChatMessage[],
	window: number,
	compaction?: Compaction | null
): ContextUsage {
	// A reply from before the compaction measured a prompt that no longer
	// exists, so only replies since then count.
	const latest = messages.findLast(
		(msg) =>
			msg.role === 'assistant' &&
			msg.stats?.promptTokens !== undefined &&
			(!compaction || msg.createdAt > compaction.createdAt)
	);
	let used =
		(latest?.stats?.promptTokens ?? 0) + (latest?.stats?.evalTokens ?? 0);
	if (!latest && compaction) {
		// Nothing has been measured since the compaction: estimate from the
		// summary and the messages still sent in full.
		const kept = messagesAfter(messages, compaction);
		used = estimateTokens(
			compaction.summary + kept.map((msg) => msg.content).join('')
		);
	}
	const share = window > 0 ? Math.min(1, used / window) : 0;
	const percent = Math.round(share * 100);
	return {
		used,
		window,
		percent,
		label: used > 0 && percent === 0 ? '<1%' : `${percent}%`,
		level: share >= 0.95 ? 'full' : share >= 0.8 ? 'high' : 'ok'
	};
}
