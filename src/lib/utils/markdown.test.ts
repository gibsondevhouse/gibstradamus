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

describe('task lists', () => {
	it('renders items as state dots with their status, not checkboxes', () => {
		const [segment] = splitMarkdownSegments(
			'- [x] Buy oats\n- [ ] Fix the bike'
		);
		expect(segment.kind).toBe('html');
		if (segment.kind !== 'html') return;
		expect(segment.html).not.toContain('<input');
		expect(segment.html).toContain('class="md-task-item" data-checked=""');
		expect(segment.html).toContain(
			'data-state="done" role="img" aria-label="Done"'
		);
		expect(segment.html).toContain(
			'data-state="idle" role="img" aria-label="Not done"'
		);
		expect(segment.html).toContain('Fix the bike');
	});

	it('leaves ordinary lists alone', () => {
		const [segment] = splitMarkdownSegments('- plain item');
		expect(segment.kind === 'html' && segment.html).toContain(
			'<li>plain item</li>'
		);
	});
});

describe('accessible names', () => {
	it('names a scrollable table and says links open a new tab', () => {
		const [table] = splitMarkdownSegments('| a | b |\n| - | - |\n| 1 | 2 |');
		expect(table.kind === 'html' && table.html).toContain(
			'tabindex="0" role="region" aria-label="Table"'
		);
		const [link] = splitMarkdownSegments('[docs](https://example.com)');
		expect(link.kind === 'html' && link.html).toContain('(opens in a new tab)');
	});
});
