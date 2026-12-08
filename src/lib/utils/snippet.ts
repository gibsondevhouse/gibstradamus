export interface SnippetPart {
	text: string;
	match: boolean;
}

/**
 * Splits a search snippet whose hits are wrapped in \u0001…\u0002 (see
 * searchSessions) into plain parts, so the UI can mark matches without HTML.
 */
export function splitSnippet(snippet: string): SnippetPart[] {
	const parts: SnippetPart[] = [];
	let match = false;
	let text = '';
	for (const char of snippet) {
		if (char === '\u0001' || char === '\u0002') {
			if (text) parts.push({ text, match });
			text = '';
			match = char === '\u0001';
			continue;
		}
		text += char === '\n' ? ' ' : char;
	}
	if (text) parts.push({ text, match });
	return parts
		.map((part) => ({ ...part, text: stripMarkdown(part.text) }))
		.filter((part) => part.text.length > 0);
}

/** Snippets come from raw markdown; drop the syntax so they read as text. */
export function stripMarkdown(text: string): string {
	return text
		.replace(/\*\*|__|`+/g, '') // bold and code marks
		.replace(/(^|\s)#{1,6}\s+/g, '$1') // heading marks
		.replace(/(^|\s)[*_](?=\S)/g, '$1') // opening single emphasis
		.replace(/(?<=\S)[*_](?=\s|$)/g, '') // closing single emphasis
		.replace(/ {2,}/g, ' ');
}
