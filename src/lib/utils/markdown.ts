import DOMPurify from 'dompurify';
import { Marked, type Token, type Tokens } from 'marked';

export type MarkdownSegment =
	| { kind: 'html'; html: string }
	| { kind: 'code'; code: string; lang: string };

const SAFE_URL_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export function escapeHtml(input: string): string {
	return input
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;')
		.replaceAll("'", '&#39;');
}

export function isSafeHref(href: string | null | undefined): string | null {
	if (!href) return null;
	const trimmed = href.trim();
	if (!trimmed) return null;
	try {
		const parsed = new URL(trimmed);
		if (SAFE_URL_PROTOCOLS.has(parsed.protocol)) {
			return parsed.href;
		}
		return null;
	} catch {
		return null;
	}
}

function createMarkdownInstance(): Marked {
	const instance = new Marked({
		gfm: true,
		breaks: true
	});

	instance.use({
		renderer: {
			html(token: Tokens.HTML | Tokens.Tag): string {
				return escapeHtml(token.text);
			},
			// Task lists use the to-do panel's language: a done or idle state
			// dot with its status as the accessible name, not a disabled
			// browser checkbox.
			checkbox(token: Tokens.Checkbox): string {
				const label = token.checked ? 'Done' : 'Not done';
				return `<span class="sm-state-dot md-task-mark" data-state="${token.checked ? 'done' : 'idle'}" role="img" aria-label="${label}"></span>`;
			},
			listitem(item: Tokens.ListItem): string {
				const body = this.parser.parse(item.tokens);
				if (!item.task) return `<li>${body}</li>\n`;
				return `<li class="md-task-item"${item.checked ? ' data-checked=""' : ''}>${body}</li>\n`;
			},
			link(token: Tokens.Link): string {
				const label = this.parser.parseInline(token.tokens);
				const safe = isSafeHref(token.href);
				if (!safe) {
					return label;
				}
				const titleAttr = token.title
					? ` title="${escapeHtml(token.title)}"`
					: '';
				return `<a href="${escapeHtml(safe)}" target="_blank" rel="noopener noreferrer"${titleAttr}><svg class="sm-icon sm-markdown-text-link-icon" width="14" height="14" aria-hidden="true"><use href="#sm-icon-globe-outline-medium"></use></svg>${label}<span class="sm-chat-accessibility-visually-hidden"> (opens in a new tab)</span></a>`;
			},
			table(token: Tokens.Table): string {
				const headerCells = token.header
					.map((cell, index) => {
						const align = token.align[index];
						const alignAttr = align ? ` align="${align}"` : '';
						return `<th${alignAttr}>${this.parser.parseInline(cell.tokens)}</th>`;
					})
					.join('');
				const bodyRows = token.rows
					.map((row) => {
						const cells = row
							.map((cell, index) => {
								const align = token.align[index];
								const alignAttr = align ? ` align="${align}"` : '';
								return `<td${alignAttr}>${this.parser.parseInline(cell.tokens)}</td>`;
							})
							.join('');
						return `<tr>${cells}</tr>`;
					})
					.join('');
				const wideClass = token.header.length >= 4 ? ' md-table-wide' : '';
				return `<div class="sm-markdown-text-table-scroll${wideClass}" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${headerCells}</tr></thead><tbody>${bodyRows}</tbody></table></div>`;
			}
		}
	});

	return instance;
}

const markedInstance = createMarkdownInstance();

export function sanitizeRenderedHtml(html: string): string {
	if (typeof window === 'undefined') {
		return html;
	}
	return DOMPurify.sanitize(html, {
		ADD_TAGS: ['svg', 'use'],
		ADD_ATTR: [
			'role',
			'aria-label',
			'data-state',
			'data-checked',
			'href',
			'target',
			'rel',
			'aria-hidden',
			'width',
			'height',
			'tabindex'
		],
		FORBID_TAGS: ['style', 'script', 'iframe', 'object', 'embed'],
		ALLOWED_URI_REGEXP: /^(?:https?:|mailto:|#sm-icon-)/i
	});
}

function segmentsFromTokens(tokens: Token[]): MarkdownSegment[] {
	const segments: MarkdownSegment[] = [];
	let buffer: Token[] = [];

	const flushBuffer = () => {
		if (buffer.length === 0) return;
		const rawHtml = markedInstance.parser(buffer);
		const safeHtml = sanitizeRenderedHtml(rawHtml);
		if (safeHtml.trim()) {
			segments.push({ kind: 'html', html: safeHtml });
		}
		buffer = [];
	};

	for (const token of tokens) {
		if (token.type === 'code') {
			flushBuffer();
			const codeToken = token as Tokens.Code;
			segments.push({
				kind: 'code',
				code: codeToken.text,
				lang: codeToken.lang ?? ''
			});
		} else {
			buffer.push(token);
		}
	}

	flushBuffer();
	return segments;
}

export function splitMarkdownSegments(markdown: string): MarkdownSegment[] {
	if (!markdown) return [];
	return segmentsFromTokens(markedInstance.lexer(markdown));
}

/** Blocks kept open at the tail: a later line can still change how they parse. */
const OPEN_BLOCKS = 2;

export interface StreamingMarkdown {
	render(markdown: string): MarkdownSegment[];
}

/**
 * Renders a reply as it grows without redoing finished work. Top-level blocks
 * that can no longer change are parsed and sanitized once and kept; only the
 * last few blocks are re-rendered as text arrives. Settled segments keep their
 * position and identity, so the DOM for them is never touched again.
 *
 * It is exact for everything except reference-style links defined later in
 * the text, so the finished reply is rendered once more with
 * splitMarkdownSegments.
 */
export function createStreamingMarkdown(): StreamingMarkdown {
	let settledText = '';
	let settled: MarkdownSegment[] = [];

	return {
		render(markdown: string): MarkdownSegment[] {
			if (!markdown.startsWith(settledText)) {
				// Not a continuation of what was rendered before: start over.
				settledText = '';
				settled = [];
			}
			const tokens = markedInstance.lexer(markdown.slice(settledText.length));
			const count = Math.max(0, tokens.length - OPEN_BLOCKS);
			if (count > 0) {
				const done = tokens.slice(0, count);
				const consumed = done.map((token) => token.raw).join('');
				// Only settle when the blocks' source is exactly the text consumed;
				// otherwise the next render could not pick up where this one ended.
				if (markdown.startsWith(consumed, settledText.length)) {
					settled = [...settled, ...segmentsFromTokens(done)];
					settledText += consumed;
					return [...settled, ...segmentsFromTokens(tokens.slice(count))];
				}
			}
			return [...settled, ...segmentsFromTokens(tokens)];
		}
	};
}
