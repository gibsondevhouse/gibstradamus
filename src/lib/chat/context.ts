import type { ChatMessage } from '#lib/types';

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
 * reply has used nothing yet.
 */
export function contextUsage(
	messages: ChatMessage[],
	window: number
): ContextUsage {
	const latest = messages.findLast(
		(msg) => msg.role === 'assistant' && msg.stats?.promptTokens !== undefined
	);
	const used =
		(latest?.stats?.promptTokens ?? 0) + (latest?.stats?.evalTokens ?? 0);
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
