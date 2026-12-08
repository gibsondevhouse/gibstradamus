import type {
	BundledLanguage,
	Highlighter,
	ThemeRegistration
} from 'shiki/bundle/web';
import { sanitizeRenderedHtml } from '#lib/utils/markdown';
import { browser } from '$app/env';

const CSS_VARS_THEME: ThemeRegistration = {
	name: 'css-variables',
	type: 'dark',
	colors: {
		'editor.foreground': 'var(--shiki-foreground)',
		'editor.background': 'var(--shiki-background)'
	},
	tokenColors: [
		{
			scope: ['comment', 'punctuation.definition.comment'],
			settings: { foreground: 'var(--shiki-token-comment)' }
		},
		{
			scope: ['string', 'string.quoted', 'string.template'],
			settings: { foreground: 'var(--shiki-token-string)' }
		},
		{
			scope: ['constant.numeric', 'constant.language', 'constant.character'],
			settings: { foreground: 'var(--shiki-token-constant)' }
		},
		{
			scope: [
				'keyword',
				'storage.type',
				'storage.modifier',
				'keyword.control',
				'keyword.operator.new'
			],
			settings: { foreground: 'var(--shiki-token-keyword)' }
		},
		{
			scope: ['entity.name.function', 'support.function', 'meta.function-call'],
			settings: { foreground: 'var(--shiki-token-function)' }
		},
		{
			scope: ['variable.parameter', 'entity.name.variable.parameter'],
			settings: { foreground: 'var(--shiki-token-parameter)' }
		},
		{
			scope: ['punctuation', 'meta.brace', 'keyword.operator'],
			settings: { foreground: 'var(--shiki-token-punctuation)' }
		},
		{
			scope: ['markup.underline.link', 'string.other.link'],
			settings: { foreground: 'var(--shiki-token-link)' }
		}
	]
};

const LANG_ALIASES: Record<string, string> = {
	js: 'javascript',
	ts: 'typescript',
	py: 'python',
	sh: 'bash',
	zsh: 'bash',
	shell: 'bash',
	yml: 'yaml',
	md: 'markdown',
	svelte: 'svelte',
	rs: 'rust'
};

let highlighterPromise: Promise<Highlighter> | null = null;

async function getHighlighter(): Promise<Highlighter> {
	if (!highlighterPromise) {
		highlighterPromise = import('shiki/bundle/web').then(
			({ createHighlighter }) =>
				createHighlighter({
					themes: [CSS_VARS_THEME],
					langs: [
						'javascript',
						'typescript',
						'python',
						'bash',
						'json',
						'html',
						'css',
						'svelte',
						'markdown',
						'yaml'
					]
				})
		);
	}
	return highlighterPromise;
}

export function normalizeLanguage(lang?: string): string {
	const raw = (lang ?? '').trim().toLowerCase().split(/\s+/)[0] ?? '';
	return LANG_ALIASES[raw] ?? raw;
}

export async function highlightCode(
	code: string,
	lang?: string
): Promise<string | null> {
	if (!browser) return null;

	const normalized = normalizeLanguage(lang);
	if (!normalized) return null;

	try {
		const highlighter = await getHighlighter();
		const loaded = highlighter.getLoadedLanguages();
		if (!loaded.includes(normalized)) {
			const { bundledLanguages } = await import('shiki/bundle/web');
			if (!(normalized in bundledLanguages)) {
				return null;
			}
			await highlighter.loadLanguage(normalized as BundledLanguage);
		}
		// Shiki escapes the code it tokenizes; sanitizing anyway keeps every
		// path from model output to {@html} behind the same DOMPurify config.
		return sanitizeRenderedHtml(
			highlighter.codeToHtml(code, {
				lang: normalized,
				theme: 'css-variables'
			})
		);
	} catch {
		return null;
	}
}
