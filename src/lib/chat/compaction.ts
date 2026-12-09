import type { ChatMessage, ChatPayloadMessage, Compaction } from '#lib/types';

/** Exchanges kept word for word when a session is compacted. */
export const KEEP_EXCHANGES = 2;

/**
 * Where to cut a session for compaction: everything before the last two
 * exchanges is summarized. Returns the number of messages to summarize, or 0
 * when there is not enough before the kept part to be worth it.
 */
export function pickCut(messages: ChatMessage[]): number {
	let userTurns = 0;
	for (let index = messages.length - 1; index >= 0; index--) {
		if (messages[index].role === 'user') {
			userTurns += 1;
			if (userTurns === KEEP_EXCHANGES) return index;
		}
	}
	return 0;
}

/** The messages the model still receives in full after a compaction. */
export function messagesAfter(
	messages: ChatMessage[],
	compaction: Compaction | null | undefined
): ChatMessage[] {
	if (!compaction) return messages;
	const index = messages.findIndex(
		(msg) => msg.id === compaction.afterMessageId
	);
	// A missing marker means the session changed underneath it; send everything
	// rather than guess.
	return index === -1 ? messages : messages.slice(index + 1);
}

const SUMMARY_INSTRUCTIONS = `You are compacting a conversation so it can continue in less space. Write a summary of the conversation below that lets you carry on as if you remembered it.

Keep: what the person wants, decisions made, facts and names given, code identifiers and file names, anything still unresolved, and the person's stated preferences.
Leave out: greetings, repetition, and wording that does not matter.

Write plain prose and short lists. Do not address the person. Do not add anything that was not said.`;

/** The request that asks the model for a summary of the part being dropped. */
export function buildSummaryPrompt(
	messages: ChatMessage[],
	previousSummary?: string
): ChatPayloadMessage[] {
	const transcript = messages
		.filter((msg) => msg.content.trim() && msg.status !== 'error')
		.map(
			(msg) => `${msg.role === 'user' ? 'Person' : 'Assistant'}: ${msg.content}`
		)
		.join('\n\n');
	const earlier = previousSummary?.trim()
		? `Summary of what came before this part:\n${previousSummary.trim()}\n\n`
		: '';
	return [
		{ role: 'system', content: SUMMARY_INSTRUCTIONS },
		{ role: 'user', content: `${earlier}Conversation:\n\n${transcript}` }
	];
}

/** How the summary is handed to the model at the start of later requests. */
export function summaryPreamble(summary: string): string {
	return `Summary of the earlier part of this conversation, which you no longer have word for word:\n${summary.trim()}`;
}
