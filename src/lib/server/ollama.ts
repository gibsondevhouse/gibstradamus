import { Ollama } from 'ollama';

const DEFAULT_OLLAMA_HOST = 'http://127.0.0.1:11434';
const DEFAULT_OLLAMA_MODEL = 'gemma4:e4b-it-qat';
// Ollama's own default window is a few thousand tokens and silently drops the
// start of long chats. gemma4:e4b-it-qat is verified at 131072 on gibdevlite.
const DEFAULT_OLLAMA_NUM_CTX = 131072;

export interface OllamaConfig {
	host: string;
	defaultModel: string;
	numCtx: number;
	/** How long a reply may go without any output before it is ended. */
	idleTimeoutMs: number;
}

export interface OllamaStatus {
	ok: boolean;
	/** The context window every request uses, for the composer's meter. */
	numCtx: number;
	host: string;
	defaultModel: string;
	models: string[];
	error?: string;
}

export function getOllamaConfig(): OllamaConfig {
	return {
		host: process.env.OLLAMA_HOST?.trim() || DEFAULT_OLLAMA_HOST,
		defaultModel: process.env.OLLAMA_MODEL?.trim() || DEFAULT_OLLAMA_MODEL,
		numCtx: parseNumCtx(process.env.OLLAMA_NUM_CTX),
		idleTimeoutMs: parseIdleTimeout(process.env.OLLAMA_IDLE_TIMEOUT)
	};
}

/**
 * Seconds of silence allowed, default 180: long enough for a cold load of a
 * large model, short enough that a hung Ollama does not spin forever.
 */
export function parseIdleTimeout(raw: string | undefined): number {
	const seconds = Number.parseInt(raw?.trim() ?? '', 10);
	return (Number.isFinite(seconds) && seconds >= 5 ? seconds : 180) * 1000;
}

export function parseNumCtx(raw: string | undefined): number {
	const value = Number.parseInt(raw?.trim() ?? '', 10);
	return Number.isFinite(value) && value >= 2048
		? value
		: DEFAULT_OLLAMA_NUM_CTX;
}

export function createOllamaClient(host?: string): Ollama {
	return new Ollama({ host: host ?? getOllamaConfig().host });
}

export async function getOllamaStatus(): Promise<OllamaStatus> {
	const { host, defaultModel, numCtx } = getOllamaConfig();
	try {
		const client = createOllamaClient(host);
		const response = await client.list();
		const models = response.models.map((item) => item.name);
		return {
			ok: true,
			numCtx,
			host,
			defaultModel,
			models
		};
	} catch (error) {
		const message =
			error instanceof Error ? error.message : 'Unable to reach Ollama';
		return {
			ok: false,
			numCtx,
			host,
			defaultModel,
			models: [],
			error: message
		};
	}
}

/**
 * The context window Ollama has actually given the configured model, read
 * from its list of loaded models. Null when the model is not loaded, Ollama
 * is unreachable, or this Ollama does not report it.
 */
export async function getLoadedContext(): Promise<number | null> {
	const { host, defaultModel } = getOllamaConfig();
	try {
		const { models } = await createOllamaClient(host).ps();
		const loaded = models.find((item) => item.name === defaultModel) as
			| { context_length?: unknown }
			| undefined;
		return typeof loaded?.context_length === 'number'
			? loaded.context_length
			: null;
	} catch {
		return null;
	}
}
