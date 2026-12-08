import { describe, expect, it } from 'vitest';
import { parseNumCtx } from './ollama';

describe('parseNumCtx', () => {
	it('defaults to the verified 131072 window', () => {
		expect(parseNumCtx(undefined)).toBe(131072);
		expect(parseNumCtx('')).toBe(131072);
	});

	it('reads a valid override', () => {
		expect(parseNumCtx(' 32768 ')).toBe(32768);
	});

	it('ignores nonsense and windows too small to hold a chat', () => {
		expect(parseNumCtx('lots')).toBe(131072);
		expect(parseNumCtx('512')).toBe(131072);
	});
});
