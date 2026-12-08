import { describe, expect, it } from 'vitest';
import { splitMarkdownSegments } from './markdown';

describe('splitMarkdownSegments', () => {
	it('splits prose and fenced code blocks cleanly', () => {
		const segments = splitMarkdownSegments(
			'Intro paragraph.\n\n```ts\nconst x = 1;\n```\n\nOutro.'
		);

		expect(segments).toHaveLength(3);
		expect(segments[0].kind).toBe('html');
		expect(segments[1]).toEqual({
			kind: 'code',
			lang: 'ts',
			code: 'const x = 1;'
		});
		expect(segments[2].kind).toBe('html');
	});

	it('escapes raw HTML so it never renders as active markup', () => {
		const segments = splitMarkdownSegments(
			'Hello <script>alert(1)</script> world'
		);
		expect(segments).toHaveLength(1);
		if (segments[0].kind === 'html') {
			expect(segments[0].html).not.toContain('<script>');
			expect(segments[0].html).toContain('&lt;script&gt;');
		}
	});

	it('drops unsafe javascript links while keeping safe https links', () => {
		const segments = splitMarkdownSegments(
			'[bad](javascript:alert(1)) and [good](https://example.com)'
		);
		expect(segments).toHaveLength(1);
		if (segments[0].kind === 'html') {
			expect(segments[0].html).not.toContain('javascript:');
			expect(segments[0].html).toContain('href="https://example.com/"');
		}
	});

	it('wraps wide tables in scroll containers', () => {
		const md = '| A | B | C | D |\n|---|---|---|---|\n| 1 | 2 | 3 | 4 |';
		const segments = splitMarkdownSegments(md);
		expect(segments).toHaveLength(1);
		if (segments[0].kind === 'html') {
			expect(segments[0].html).toContain(
				'sm-markdown-text-table-scroll md-table-wide'
			);
		}
	});
});
