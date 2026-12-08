import { describe, expect, it } from 'vitest';
import { splitSnippet } from './snippet';

describe('splitSnippet', () => {
	it('separates marked hits from the text around them', () => {
		expect(
			splitSnippet('…the \u0001quick\u0002 brown \u0001fox\u0002')
		).toEqual([
			{ text: '…the ', match: false },
			{ text: 'quick', match: true },
			{ text: ' brown ', match: false },
			{ text: 'fox', match: true }
		]);
	});

	it('keeps markup-looking text as plain text and flattens newlines', () => {
		expect(splitSnippet('<b>\u0001x\u0002</b>\nnext')).toEqual([
			{ text: '<b>', match: false },
			{ text: 'x', match: true },
			{ text: '</b> next', match: false }
		]);
	});
});

describe('splitSnippet markdown', () => {
	it('drops emphasis, code and heading marks around the text', () => {
		expect(
			splitSnippet(
				'**Refrigerate it.** 1. **\u0001Feed\u0002 Heavily:** use `jar`'
			)
		).toEqual([
			{ text: 'Refrigerate it. 1. ', match: false },
			{ text: 'Feed', match: true },
			{ text: ' Heavily: use jar', match: false }
		]);
		expect(splitSnippet('## Steps *now*')).toEqual([
			{ text: 'Steps now', match: false }
		]);
	});

	it('keeps underscores inside words', () => {
		expect(splitSnippet('call snake_case_name')).toEqual([
			{ text: 'call snake_case_name', match: false }
		]);
	});
});
