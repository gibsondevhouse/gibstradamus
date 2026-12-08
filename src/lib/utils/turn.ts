import { stripMarkdown } from '#lib/utils/snippet';

/** Reasoning as one line of plain text, with list and quote marks removed. */
function plainLines(markdown: string): string[] {
	return markdown
		.split('\n')
		.map((line) =>
			stripMarkdown(
				line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, '').replace(/^\s*>\s?/, '')
			)
				.replace(/\s+/g, ' ')
				.trim()
		)
		.filter(Boolean);
}

/**
 * The one line a closed reasoning row shows. While the model is thinking it is
 * the latest line, so the row reads as live; afterwards it is the first line
 * that says something, skipping labels like "Analyze the request:".
 */
export function thinkingSummary(thinking: string, streaming: boolean): string {
	// While streaming only the newest line shows, so only the tail is read.
	const lines = plainLines(streaming ? thinking.slice(-600) : thinking);
	if (lines.length === 0) return '';
	if (streaming) return lines[lines.length - 1];
	const telling = lines.find(
		(line) => !line.endsWith(':') && line.split(' ').length >= 4
	);
	return telling ?? lines[0];
}

const ANNOUNCE_CHARS = 1500;

/**
 * A reply as plain text for a screen reader's live region: no markdown marks,
 * code blocks named rather than read out, and long replies cut with a pointer
 * to the transcript.
 */
export function toAnnouncement(markdown: string): string {
	const withoutCode = markdown.replace(
		/```[\s\S]*?(```|$)/g,
		'\nCode block.\n'
	);
	const text = plainLines(withoutCode).join(' ');
	if (text.length <= ANNOUNCE_CHARS) return text;
	const cut = text.slice(0, ANNOUNCE_CHARS);
	return `${cut.slice(0, cut.lastIndexOf(' '))}… The rest is in the conversation.`;
}

/** 0.4s → "1s", 6400ms → "6s", 72000ms → "1m 12s". */
export function formatDuration(ms: number): string {
	const total = Math.max(1, Math.round(ms / 1000));
	const minutes = Math.floor(total / 60);
	const seconds = total % 60;
	if (minutes === 0) return `${seconds}s`;
	return seconds === 0 ? `${minutes}m` : `${minutes}m ${seconds}s`;
}

export interface TurnError {
	title: string;
	message: string;
	/** The raw cause, shown small for anyone debugging; absent when it adds nothing. */
	detail?: string;
}

/** Turns a raw failure into what the owner can do about it. */
export function describeTurnError(raw: string): TurnError {
	const text = raw.trim();
	if (
		/not reachable|ECONNREFUSED|fetch failed|Failed to fetch|NetworkError/i.test(
			text
		)
	) {
		return {
			title: 'Ollama isn’t reachable',
			message: 'Start Ollama, then retry.',
			detail: /^Ollama is not reachable\.?$/i.test(text) ? undefined : text
		};
	}
	if (/stopped responding/i.test(text)) {
		return {
			title: 'Ollama stopped responding',
			message:
				'It may be loading a large model or out of memory. Retry in a moment.'
		};
	}
	if (/not installed|model .* not found|pull/i.test(text)) {
		return {
			title: 'Model not available',
			message:
				'Pull it with Ollama, or set OLLAMA_MODEL to an installed model.',
			detail: text
		};
	}
	if (/still replying/i.test(text)) {
		return { title: 'Still replying', message: text };
	}
	if (/no longer exists/i.test(text)) {
		return {
			title: 'Session deleted',
			message: 'Start a new session to keep chatting.'
		};
	}
	return {
		title: 'The reply failed',
		message: 'Retry, or send a new message.',
		detail: text || undefined
	};
}
