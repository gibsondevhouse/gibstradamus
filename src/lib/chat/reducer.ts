import type { ChatMessage, ChatStreamEvent } from '#lib/types';

/** Applies one stream event to the assistant message it belongs to. */
export function applyStreamEvent(
	msg: ChatMessage,
	event: ChatStreamEvent,
	now: number = Date.now()
): ChatMessage {
	switch (event.type) {
		case 'session':
			// Names the saved session; the message itself is unchanged.
			return msg;
		case 'thinking':
			return { ...msg, thinking: (msg.thinking ?? '') + event.delta };
		case 'content':
			return { ...msg, content: msg.content + event.delta };
		case 'done':
			return { ...msg, status: 'done', createdAt: now, stats: event.stats };
		case 'error':
			return { ...msg, status: 'error', error: event.error };
	}
}

/** Closes a turn that is still streaming when the response body ends. */
export function settleStream(
	msg: ChatMessage,
	now: number = Date.now()
): ChatMessage {
	return msg.status === 'streaming'
		? { ...msg, status: 'done', createdAt: now }
		: msg;
}
