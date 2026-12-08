import type { ChatStreamEvent } from '#lib/types';

/**
 * Merges runs of thinking or content deltas into one event each, so a frame's
 * worth of tokens costs one update. Order is kept, and no other event is
 * merged or moved.
 */
export function coalesceEvents(events: ChatStreamEvent[]): ChatStreamEvent[] {
	const out: ChatStreamEvent[] = [];
	for (const event of events) {
		const last = out.at(-1);
		if (
			last &&
			(event.type === 'thinking' || event.type === 'content') &&
			last.type === event.type
		) {
			out[out.length - 1] = {
				type: event.type,
				delta: last.delta + event.delta
			};
		} else {
			out.push(event);
		}
	}
	return out;
}
