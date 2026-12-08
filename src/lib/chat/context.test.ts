import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '#lib/types';
import { contextUsage } from './context';

const reply = (promptTokens?: number, evalTokens?: number): ChatMessage => ({
	id: `a-${promptTokens}`,
	role: 'assistant',
	content: 'x',
	status: 'done',
	createdAt: 0,
	stats:
		promptTokens === undefined
			? undefined
			: { model: 'm', promptTokens, evalTokens }
});

describe('contextUsage', () => {
	it('is empty before any reply has finished', () => {
		expect(contextUsage([], 131072)).toMatchObject({
			used: 0,
			percent: 0,
			label: '0%',
			level: 'ok'
		});
	});

	it('counts the latest reply: prompt plus what the model wrote', () => {
		const usage = contextUsage([reply(1000, 200), reply(40000, 9152)], 131072);
		expect(usage).toMatchObject({ used: 49152, percent: 38, label: '38%' });
	});

	it('skips replies without counts, such as failed ones', () => {
		expect(contextUsage([reply(2000, 48), reply()], 4096).used).toBe(2048);
	});

	it('shows a trace of use as less than one percent', () => {
		expect(contextUsage([reply(30, 5)], 131072).label).toBe('<1%');
	});

	it('flags a window that is nearly or completely full', () => {
		expect(contextUsage([reply(3400, 0)], 4096).level).toBe('high');
		expect(contextUsage([reply(4000, 0)], 4096).level).toBe('full');
		expect(contextUsage([reply(9000, 0)], 4096)).toMatchObject({
			percent: 100,
			level: 'full'
		});
	});
});
