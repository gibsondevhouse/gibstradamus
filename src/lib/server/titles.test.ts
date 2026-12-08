import { describe, expect, it } from 'vitest';
import type { ChatMessage } from '#lib/types';
import { buildTitlePrompt, cleanTitle } from './titles';

const turn = (role: ChatMessage['role'], content: string): ChatMessage => ({
	id: role,
	role,
	content,
	status: 'done',
	createdAt: 0
});

describe('buildTitlePrompt', () => {
	it('needs both the first message and the first reply', () => {
		expect(buildTitlePrompt([turn('user', 'Hi')])).toBeNull();
		const prompt = buildTitlePrompt([
			turn('user', 'Hi'),
			turn('assistant', 'Hello')
		]);
		expect(prompt?.[0].role).toBe('system');
		expect(prompt?.[1].content).toContain('First message:\nHi');
	});
});

describe('cleanTitle', () => {
	it('strips quotes, labels, markdown and end punctuation', () => {
		expect(cleanTitle('"Planning a Lisbon trip."')).toBe(
			'Planning a Lisbon trip'
		);
		expect(cleanTitle('Title: **Sourdough basics**')).toBe('Sourdough basics');
		expect(cleanTitle('\n\nFirst line wins\nsecond')).toBe('First line wins');
	});

	it('rejects empty output and paragraphs', () => {
		expect(cleanTitle('   ')).toBeNull();
		expect(cleanTitle('"…"')).not.toBe('');
		expect(
			cleanTitle(
				'This conversation is about many different things that the user asked about today'
			)
		).toBeNull();
	});
});
