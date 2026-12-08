import { describe, expect, it } from 'vitest';
import type { ChatStreamEvent } from '#lib/types';
import { readChatStream } from './stream';

describe('readChatStream', () => {
	it('parses NDJSON events split across chunk boundaries', async () => {
		const encoder = new TextEncoder();
		const chunks = [
			'{"type":"thinking","delta":"Let me',
			' think"}\n{"type":"content","delta":"Hello"}\n',
			'{"type":"done","stats":{"model":"gemma4:e4b-it-qat","evalTokens":12}}'
		];

		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				for (const chunk of chunks) {
					controller.enqueue(encoder.encode(chunk));
				}
				controller.close();
			}
		});

		const events: ChatStreamEvent[] = [];
		for await (const event of readChatStream(stream)) {
			events.push(event);
		}

		expect(events).toEqual([
			{ type: 'thinking', delta: 'Let me think' },
			{ type: 'content', delta: 'Hello' },
			{
				type: 'done',
				stats: { model: 'gemma4:e4b-it-qat', evalTokens: 12 }
			}
		]);
	});
});

describe('readChatStream with a malformed line', () => {
	it('skips the bad line and keeps the rest of the reply', async () => {
		const encoder = new TextEncoder();
		const stream = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(
					encoder.encode(
						'{"type":"content","delta":"A"}\n{not json\n{"type":"content","delta":"B"}\n'
					)
				);
				controller.close();
			}
		});

		const events: ChatStreamEvent[] = [];
		for await (const event of readChatStream(stream)) {
			events.push(event);
		}

		expect(events).toEqual([
			{ type: 'content', delta: 'A' },
			{ type: 'content', delta: 'B' }
		]);
	});
});
