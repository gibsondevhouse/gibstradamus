export interface ValidatedChatRequest {
	/** The new user message; earlier turns come from the saved session. */
	message: string;
	/**
	 * Replace the session's last reply instead of sending a new message:
	 * Retry after a failure, Regenerate after a reply. `message` is then empty.
	 */
	regenerate: boolean;
	/** Absent on the first message, which creates the session. */
	sessionId?: string;
	model?: string;
}

/** Whole request body. A full 131072-token window is roughly 500 KB of text. */
export const MAX_BODY_BYTES = 2 * 1024 * 1024;
export const MAX_CONTENT_CHARS = 200_000;
export const MAX_MODEL_CHARS = 200;
export const MAX_TITLE_INPUT_CHARS = 200;
/** Small JSON bodies (rename, title): far more than either ever needs. */
export const MAX_SMALL_BODY_BYTES = 16 * 1024;

/** Reads a small JSON body, or null when it is too large or not JSON. */
export async function readSmallJson(request: Request): Promise<unknown | null> {
	if (
		Number(request.headers.get('content-length') ?? 0) > MAX_SMALL_BODY_BYTES
	) {
		return null;
	}
	try {
		const text = await request.text();
		if (text.length > MAX_SMALL_BODY_BYTES) return null;
		return text ? JSON.parse(text) : {};
	} catch {
		return null;
	}
}

const SESSION_ID =
	/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function isSessionId(value: unknown): value is string {
	return typeof value === 'string' && SESSION_ID.test(value);
}

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

export function validateChatRequest(
	body: unknown
): Result<ValidatedChatRequest> {
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		return { ok: false, error: 'Request body must be a JSON object.' };
	}
	const raw = body as Record<string, unknown>;

	if (raw.regenerate !== undefined && typeof raw.regenerate !== 'boolean') {
		return { ok: false, error: 'regenerate must be true or false.' };
	}
	const regenerate = raw.regenerate === true;

	if (regenerate) {
		if (raw.message !== undefined) {
			return { ok: false, error: 'A regenerate request takes no message.' };
		}
		if (raw.sessionId === undefined) {
			return { ok: false, error: 'A regenerate request needs a sessionId.' };
		}
	} else if (
		typeof raw.message !== 'string' ||
		raw.message.trim().length === 0
	) {
		return { ok: false, error: 'message must be a non-empty string.' };
	} else if (raw.message.length > MAX_CONTENT_CHARS) {
		return {
			ok: false,
			error: `The message is over ${MAX_CONTENT_CHARS.toLocaleString('en-US')} characters.`
		};
	}
	const message = regenerate ? '' : (raw.message as string);

	let sessionId: string | undefined;
	if (raw.sessionId !== undefined) {
		if (!isSessionId(raw.sessionId)) {
			return { ok: false, error: 'sessionId is not a valid session id.' };
		}
		sessionId = raw.sessionId;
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

	return { ok: true, data: { message, regenerate, sessionId, model } };
}

export function validateRename(body: unknown): Result<{ title: string }> {
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		return { ok: false, error: 'Request body must be a JSON object.' };
	}
	const title = (body as Record<string, unknown>).title;
	if (typeof title !== 'string' || title.trim().length === 0) {
		return { ok: false, error: 'A session name cannot be empty.' };
	}
	if (title.length > MAX_TITLE_INPUT_CHARS) {
		return { ok: false, error: 'A session name is limited to 200 characters.' };
	}
	return { ok: true, data: { title: title.trim() } };
}
