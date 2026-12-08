import type { ChatMessage, ChatPayloadMessage } from '#lib/types';

/**
 * Turns the transcript into the history sent to /api/chat.
 *
 * Only turns the model can build on are kept: finished turns, and stopped
 * turns that produced text before the stop. Errored turns and turns with no
 * text are dropped, because the server rejects empty content and a failed
 * reply is not context the model should see.
 */
export function buildPayload(messages: ChatMessage[]): ChatPayloadMessage[] {
	return messages
		.filter((msg) => {
			if (msg.content.trim().length === 0) return false;
			return msg.status === 'done' || msg.status === 'stopped';
		})
		.map((msg) => ({ role: msg.role, content: msg.content }));
}
