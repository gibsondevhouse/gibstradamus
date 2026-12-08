export type MessageRole = 'user' | 'assistant';

export interface ChatTurnStats {
	model: string;
	promptTokens?: number;
	evalTokens?: number;
	totalDurationMs?: number;
	/** From the first thinking token to the first reply token. */
	thinkingMs?: number;
}

export interface ChatMessage {
	id: string;
	role: MessageRole;
	content: string;
	thinking?: string;
	createdAt: number;
	status: 'streaming' | 'done' | 'stopped' | 'error';
	error?: string;
	stats?: ChatTurnStats;
}

export interface ChatPayloadMessage {
	role: 'user' | 'assistant' | 'system';
	content: string;
}

export interface SessionSummary {
	id: string;
	title: string;
	/** Who wrote the title: the first message, the model, or the owner. */
	titleSource: 'first' | 'model' | 'user';
	updatedAt: number;
	/** A reply is streaming for this session right now. */
	running: boolean;
}

export interface SessionDetail extends SessionSummary {
	messages: ChatMessage[];
}

export interface SearchResult {
	id: string;
	title: string;
	updatedAt: number;
	/** The matching passage for a message match, with \u0001…\u0002 around the hit. */
	snippet?: string;
}

export type ChatStreamEvent =
	| {
			type: 'session';
			session: SessionSummary;
			userMessageId: string;
			assistantMessageId: string;
	  }
	| { type: 'thinking'; delta: string }
	| { type: 'content'; delta: string }
	| { type: 'done'; stats: ChatTurnStats }
	| { type: 'error'; error: string };
