import type { ChatPayloadMessage } from '#lib/types';

export interface ValidatedChatRequest {
	messages: ChatPayloadMessage[];
	model?: string;
}

const ALLOWED_ROLES = new Set(['user', 'assistant', 'system']);

/** Whole request body. A full 131072-token window is roughly 500 KB of text. */
export const MAX_BODY_BYTES = 2 * 1024 * 1024;
export const MAX_MESSAGES = 500;
export const MAX_CONTENT_CHARS = 200_000;
export const MAX_MODEL_CHARS = 200;

export function validateChatRequest(
	body: unknown
): { ok: true; data: ValidatedChatRequest } | { ok: false; error: string } {
	if (!body || typeof body !== 'object') {
		return { ok: false, error: 'Request body must be a JSON object.' };
	}

	const raw = body as Record<string, unknown>;
	if (!Array.isArray(raw.messages) || raw.messages.length === 0) {
		return { ok: false, error: 'messages must be a non-empty array.' };
	}
	if (raw.messages.length > MAX_MESSAGES) {
		return {
			ok: false,
			error: `This chat is over ${MAX_MESSAGES} messages. Start a new chat.`
		};
	}

	const messages: ChatPayloadMessage[] = [];
	for (const entry of raw.messages) {
		if (!entry || typeof entry !== 'object') {
			return { ok: false, error: 'Each message must be an object.' };
		}
		const msg = entry as Record<string, unknown>;
		if (typeof msg.role !== 'string' || !ALLOWED_ROLES.has(msg.role)) {
			return {
				ok: false,
				error: 'Message role must be user, assistant, or system.'
			};
		}
		if (typeof msg.content !== 'string' || msg.content.trim().length === 0) {
			return {
				ok: false,
				error: 'Message content must be a non-empty string.'
			};
		}
		if (msg.content.length > MAX_CONTENT_CHARS) {
			return {
				ok: false,
				error: `A message is over ${MAX_CONTENT_CHARS.toLocaleString('en-US')} characters.`
			};
		}
		messages.push({
			role: msg.role as ChatPayloadMessage['role'],
			content: msg.content
		});
	}

	let model: string | undefined;
	if (raw.model !== undefined) {
		if (
			typeof raw.model !== 'string' ||
			raw.model.trim().length === 0 ||
			raw.model.length > MAX_MODEL_CHARS
		) {
			return { ok: false, error: 'model must be a non-empty string when set.' };
		}
		model = raw.model.trim();
	}

	return { ok: true, data: { messages, model } };
}
