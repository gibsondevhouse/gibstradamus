import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '#lib/types';
import { applyStreamEvent, settleStream } from './reducer';

const base: ChatMessage = {
	id: 'a1',
	role: 'assistant',
	content: '',
	thinking: '',
	createdAt: 0,
	status: 'streaming'
};

describe('applyStreamEvent', () => {
	it('appends thinking and content deltas', () => {
		let msg = applyStreamEvent(base, { type: 'thinking', delta: 'Hmm' });
		msg = applyStreamEvent(msg, { type: 'content', delta: 'Hel' });
		msg = applyStreamEvent(msg, { type: 'content', delta: 'lo' });
		expect(msg.thinking).toBe('Hmm');
		expect(msg.content).toBe('Hello');
		expect(msg.status).toBe('streaming');
	});

	it('marks done with stats and a fresh timestamp', () => {
		const stats = { model: 'm', evalTokens: 3 };
		const msg = applyStreamEvent(base, { type: 'done', stats }, 42);
		expect(msg).toMatchObject({ status: 'done', stats, createdAt: 42 });
	});

	it('marks error and keeps text received so far', () => {
		const withText = { ...base, content: 'part' };
		const msg = applyStreamEvent(withText, { type: 'error', error: 'boom' });
		expect(msg).toMatchObject({
			status: 'error',
			error: 'boom',
			content: 'part'
		});
	});
});

describe('settleStream', () => {
	it('closes a turn left streaming by an early end of the body', () => {
		expect(settleStream(base, 7)).toMatchObject({
			status: 'done',
			createdAt: 7
		});
	});

	it('leaves finished turns alone', () => {
		const errored = { ...base, status: 'error' as const };
		expect(settleStream(errored)).toBe(errored);
	});
});
