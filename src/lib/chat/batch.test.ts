import { describe, expect, it } from 'vitest';
import type { ChatStreamEvent } from '#lib/types';
import { coalesceEvents } from './batch';

describe('coalesceEvents', () => {
	it('joins runs of the same delta and keeps the order of everything else', () => {
		const events: ChatStreamEvent[] = [
			{ type: 'thinking', delta: 'a' },
			{ type: 'thinking', delta: 'b' },
			{ type: 'content', delta: 'H' },
			{ type: 'content', delta: 'i' },
			{ type: 'thinking', delta: 'c' },
			{ type: 'done', stats: { model: 'm' } }
		];
		expect(coalesceEvents(events)).toEqual([
			{ type: 'thinking', delta: 'ab' },
			{ type: 'content', delta: 'Hi' },
			{ type: 'thinking', delta: 'c' },
			{ type: 'done', stats: { model: 'm' } }
		]);
	});

	it('returns nothing for nothing and does not change its input', () => {
		const events: ChatStreamEvent[] = [
			{ type: 'content', delta: 'a' },
			{ type: 'content', delta: 'b' }
		];
		expect(coalesceEvents([])).toEqual([]);
		coalesceEvents(events);
		expect(events).toHaveLength(2);
	});
});
