import { describe, expect, it } from 'vitest';
import { validateChatRequest } from './chat-validation';

describe('validateChatRequest', () => {
	it('accepts valid messages and optional model', () => {
		const result = validateChatRequest({
			model: ' gemma4:e4b-it-qat ',
			messages: [{ role: 'user', content: 'Hello there' }]
		});

		expect(result).toEqual({
			ok: true,
			data: {
				model: 'gemma4:e4b-it-qat',
				messages: [{ role: 'user', content: 'Hello there' }]
			}
		});
	});

	it('rejects empty messages arrays', () => {
		const result = validateChatRequest({ messages: [] });
		expect(result.ok).toBe(false);
	});

	it('rejects unsupported roles', () => {
		const result = validateChatRequest({
			messages: [{ role: 'tool', content: 'output' }]
		});
		expect(result.ok).toBe(false);
	});

	it('rejects whitespace-only message content', () => {
		const result = validateChatRequest({
			messages: [{ role: 'user', content: '   ' }]
		});
		expect(result.ok).toBe(false);
	});

	it('rejects blank model string', () => {
		const result = validateChatRequest({
			model: '  ',
			messages: [{ role: 'user', content: 'hi' }]
		});
		expect(result.ok).toBe(false);
	});
});
