import { describe, expect, it } from 'vitest';
import {
	describeTurnError,
	formatDuration,
	thinkingSummary,
	toAnnouncement
} from './turn';

const thinking = `**Analyze the Request:**
* **Goal:** a weekly plan with three parts.
* **Format:** a checklist.

Keep it short and practical.`;

describe('thinkingSummary', () => {
	it('picks the first line that says something, as plain text', () => {
		expect(thinkingSummary(thinking, false)).toBe(
			'Goal: a weekly plan with three parts.'
		);
	});

	it('follows the newest line while streaming', () => {
		expect(thinkingSummary(thinking, true)).toBe(
			'Keep it short and practical.'
		);
	});

	it('falls back to the first line, and to nothing for blank input', () => {
		expect(thinkingSummary('**Plan:**', false)).toBe('Plan:');
		expect(thinkingSummary('  \n ', false)).toBe('');
	});
});

describe('formatDuration', () => {
	it('rounds to whole seconds and switches to minutes', () => {
		expect(formatDuration(400)).toBe('1s');
		expect(formatDuration(6400)).toBe('6s');
		expect(formatDuration(72_000)).toBe('1m 12s');
		expect(formatDuration(120_000)).toBe('2m');
	});
});

describe('describeTurnError', () => {
	it('explains an unreachable Ollama without repeating itself', () => {
		expect(describeTurnError('Ollama is not reachable.')).toEqual({
			title: 'Ollama isn’t reachable',
			message: 'Start Ollama, then retry.',
			detail: undefined
		});
		expect(describeTurnError('TypeError: fetch failed').detail).toBe(
			'TypeError: fetch failed'
		);
	});

	it('explains a reply that timed out', () => {
		expect(describeTurnError('Ollama stopped responding.').title).toBe(
			'Ollama stopped responding'
		);
	});

	it('keeps an unknown cause as the detail', () => {
		expect(describeTurnError('model crashed')).toEqual({
			title: 'The reply failed',
			message: 'Retry, or send a new message.',
			detail: 'model crashed'
		});
	});
});

describe('toAnnouncement', () => {
	it('reads a reply as plain text and names code blocks', () => {
		expect(
			toAnnouncement(
				'## Steps\n\n- **First:** run it\n\n```bash\nrm -rf x\n```\n\nDone.'
			)
		).toBe('Steps First: run it Code block. Done.');
	});

	it('cuts a long reply at a word and points to the conversation', () => {
		const spoken = toAnnouncement('word '.repeat(600));
		expect(spoken.length).toBeLessThan(1560);
		expect(spoken.endsWith('word… The rest is in the conversation.')).toBe(
			true
		);
	});
});
