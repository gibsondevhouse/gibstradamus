import { describe, expect, it } from 'vitest';
import {
	isSessionId,
	MAX_CONTENT_CHARS,
	validateChatRequest,
	validateRename
} from './chat-validation';

const SESSION = '3f2b8c1e-6a4d-4e2f-9b1a-7c5d3e8f0a12';

describe('validateChatRequest', () => {
	it('accepts a first message with an optional model', () => {
		expect(
			validateChatRequest({
				message: 'Hello there',
				model: ' gemma4:e4b-it-qat '
			})
		).toEqual({
			ok: true,
			data: {
				message: 'Hello there',
				model: 'gemma4:e4b-it-qat',
				regenerate: false,
				sessionId: undefined
			}
		});
	});

	it('accepts a follow-up in an existing session', () => {
		const result = validateChatRequest({ message: 'More', sessionId: SESSION });
		expect(result).toMatchObject({ ok: true, data: { sessionId: SESSION } });
	});

	it('rejects empty or whitespace-only messages', () => {
		expect(validateChatRequest({ message: '   ' }).ok).toBe(false);
		expect(validateChatRequest({}).ok).toBe(false);
		expect(validateChatRequest([]).ok).toBe(false);
	});

	it('rejects a message over the length cap', () => {
		const result = validateChatRequest({
			message: 'x'.repeat(MAX_CONTENT_CHARS + 1)
		});
		expect(result.ok).toBe(false);
	});

	it('rejects a malformed session id, so it never reaches a query', () => {
		expect(
			validateChatRequest({ message: 'hi', sessionId: "x' OR 1=1 --" }).ok
		).toBe(false);
		expect(validateChatRequest({ message: 'hi', sessionId: 42 }).ok).toBe(
			false
		);
	});

	it('accepts a regenerate request only with a session and no message', () => {
		expect(
			validateChatRequest({ regenerate: true, sessionId: SESSION })
		).toMatchObject({ ok: true, data: { regenerate: true, message: '' } });
		expect(validateChatRequest({ regenerate: true }).ok).toBe(false);
		expect(
			validateChatRequest({
				regenerate: true,
				sessionId: SESSION,
				message: 'x'
			}).ok
		).toBe(false);
		expect(validateChatRequest({ message: 'x', regenerate: 'yes' }).ok).toBe(
			false
		);
	});

	it('rejects blank and overlong model names', () => {
		expect(validateChatRequest({ message: 'hi', model: '  ' }).ok).toBe(false);
		expect(
			validateChatRequest({ message: 'hi', model: 'm'.repeat(201) }).ok
		).toBe(false);
	});
});

describe('validateRename', () => {
	it('trims a valid name', () => {
		expect(validateRename({ title: '  Trip plan  ' })).toEqual({
			ok: true,
			data: { title: 'Trip plan' }
		});
	});

	it('rejects empty and overlong names', () => {
		expect(validateRename({ title: ' ' }).ok).toBe(false);
		expect(validateRename({ title: 'x'.repeat(201) }).ok).toBe(false);
		expect(validateRename(null).ok).toBe(false);
	});
});

describe('isSessionId', () => {
	it('accepts only lowercase UUIDs', () => {
		expect(isSessionId(SESSION)).toBe(true);
		expect(isSessionId(SESSION.toUpperCase())).toBe(false);
		expect(isSessionId('../etc')).toBe(false);
	});
});
