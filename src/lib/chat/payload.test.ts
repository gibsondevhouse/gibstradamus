import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '#lib/types';
import { buildPayload } from './payload';

function msg(
	role: ChatMessage['role'],
	content: string,
	status: ChatMessage['status'] = 'done'
): ChatMessage {
	return { id: `${role}-${content}`, role, content, status, createdAt: 0 };
}

describe('buildPayload', () => {
	it('keeps finished turns in order', () => {
		expect(
			buildPayload([msg('user', 'Hi'), msg('assistant', 'Hello')])
		).toEqual([
			{ role: 'user', content: 'Hi' },
			{ role: 'assistant', content: 'Hello' }
		]);
	});

	// Regression: an empty errored or stopped reply used to be sent, and the
	// server's non-empty check then rejected every later message with a 400.
	it('drops empty errored and stopped replies', () => {
		expect(
			buildPayload([
				msg('user', 'First'),
				msg('assistant', '', 'error'),
				msg('user', 'Second'),
				msg('assistant', '', 'stopped'),
				msg('user', 'Third')
			])
		).toEqual([
			{ role: 'user', content: 'First' },
			{ role: 'user', content: 'Second' },
			{ role: 'user', content: 'Third' }
		]);
	});

	it('drops errored replies even when they have partial text', () => {
		expect(
			buildPayload([msg('user', 'Q'), msg('assistant', 'Half an', 'error')])
		).toEqual([{ role: 'user', content: 'Q' }]);
	});

	it('keeps stopped replies that produced text', () => {
		expect(
			buildPayload([msg('user', 'Q'), msg('assistant', 'Partial', 'stopped')])
		).toEqual([
			{ role: 'user', content: 'Q' },
			{ role: 'assistant', content: 'Partial' }
		]);
	});

	it('drops a reply that is still streaming', () => {
		expect(
			buildPayload([msg('user', 'Q'), msg('assistant', 'so far', 'streaming')])
		).toEqual([{ role: 'user', content: 'Q' }]);
	});
});
