import type { ChatStreamEvent } from '#lib/types';

function parseLine(line: string): ChatStreamEvent | null {
	const trimmed = line.trim();
	if (!trimmed) return null;
	try {
		const event = JSON.parse(trimmed) as ChatStreamEvent;
		return event && typeof event === 'object' && 'type' in event ? event : null;
	} catch {
		// One bad line must not end the whole reply; skip it.
		console.warn('Skipped malformed chat stream line');
		return null;
	}
}

/**
 * Incrementally parse an NDJSON ReadableStream into ChatStreamEvent objects.
 */
export async function* readChatStream(
	stream: ReadableStream<Uint8Array>
): AsyncGenerator<ChatStreamEvent, void, unknown> {
	const reader = stream.getReader();
	const decoder = new TextDecoder();
	let buffer = '';

	try {
		while (true) {
			const { done, value } = await reader.read();
			if (done) break;

			buffer += decoder.decode(value, { stream: true });
			const lines = buffer.split('\n');
			buffer = lines.pop() ?? '';

			for (const line of lines) {
				const event = parseLine(line);
				if (event) yield event;
			}
		}

		buffer += decoder.decode();
		const trailing = parseLine(buffer);
		if (trailing) yield trailing;
	} finally {
		reader.releaseLock();
	}
}
