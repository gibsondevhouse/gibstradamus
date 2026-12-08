import { describe, expect, it } from 'vitest';
import {
	createStreamingMarkdown,
	type MarkdownSegment,
	splitMarkdownSegments
} from './markdown';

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

describe('createStreamingMarkdown', () => {
	const reply = `Intro line with **bold** and \`code\`.

## Steps

- [x] First item
- [ ] Second item
  continues here

1. One
2. Two

   Loose paragraph in the list.

| Day | Minutes |
| --- | --- |
| Mon | 30 |
| Wed | 45 |

> A quote
> over two lines.

\`\`\`ts
const x = 1;

const y = 2;
\`\`\`

Setext heading
--------------

Final paragraph with a [link](https://example.com).
`;

	/** Adjacent html segments are one run of DOM; compare them joined. */
	const flatten = (segments: MarkdownSegment[]) =>
		segments
			.reduce<string[]>((out, segment) => {
				const text =
					segment.kind === 'html'
						? segment.html
						: `\u0000code:${segment.lang}:${segment.code}\u0000`;
				const last = out.at(-1);
				if (segment.kind === 'html' && last && !last.startsWith('\u0000')) {
					out[out.length - 1] = last + text;
				} else {
					out.push(text);
				}
				return out;
			}, [])
			.map((part) => part.replace(/\s+/g, ' ').trim());

	it('matches a full render at every step of a streamed reply', () => {
		const streaming = createStreamingMarkdown();
		for (let end = 1; end <= reply.length; end += 3) {
			const prefix = reply.slice(0, end);
			expect(flatten(streaming.render(prefix)), `at ${end}`).toEqual(
				flatten(splitMarkdownSegments(prefix))
			);
		}
		expect(flatten(streaming.render(reply))).toEqual(
			flatten(splitMarkdownSegments(reply))
		);
	});

	it('keeps settled segments identical between renders', () => {
		const streaming = createStreamingMarkdown();
		const early = streaming.render(reply.slice(0, 260));
		const later = streaming.render(reply.slice(0, 400));
		// The first segment is settled blocks; the rest is the open tail.
		expect(early.length).toBeGreaterThan(1);
		expect(later.length).toBeGreaterThan(early.length);
		expect(later[0]).toBe(early[0]);
	});

	it('starts over when the text is not a continuation', () => {
		const streaming = createStreamingMarkdown();
		streaming.render(reply);
		expect(flatten(streaming.render('Something else.'))).toEqual(
			flatten(splitMarkdownSegments('Something else.'))
		);
	});
});
