import type { ChatMessage, ChatPayloadMessage } from '#lib/types';

const EXCERPT_CHARS = 1500;

/** The prompt that asks the model to name a session from its opening turn. */
export function buildTitlePrompt(
	messages: ChatMessage[]
): ChatPayloadMessage[] | null {
	const user = messages.find((m) => m.role === 'user' && m.content.trim());
	const reply = messages.find(
		(m) => m.role === 'assistant' && m.content.trim()
	);
	if (!user || !reply) return null;
	return [
		{
			role: 'system',
			content:
				'You name chat sessions. Reply with only a title of 3 to 6 words in sentence case that says what the conversation is about. No quotes, no ending punctuation, no emoji, no preamble.'
		},
		{
			role: 'user',
			content: `First message:\n${user.content.slice(0, EXCERPT_CHARS)}\n\nFirst reply:\n${reply.content.slice(0, EXCERPT_CHARS)}`
		}
	];
}

/**
 * Cleans what the model returned into a usable title, or null when it is
 * unusable (empty, or a whole paragraph instead of a title).
 */
export function cleanTitle(raw: string): string | null {
	let title = raw
		.split('\n')
		.map((line) => line.trim())
		.find(Boolean);
	if (!title) return null;
	title = title
		.replace(/^(title|session title)\s*:\s*/i, '')
		.replace(/^[#*_`"'“”‘’\s]+|[*_`"'“”‘’\s]+$/g, '')
		.replace(/[.!?:;,]+$/, '')
		.trim();
	if (!title) return null;
	const words = title.split(/\s+/);
	if (words.length > 12) return null;
	return title.length > 80 ? `${title.slice(0, 79).trimEnd()}…` : title;
}
