export type MessageRole = 'user' | 'assistant';

export interface ChatTurnStats {
	model: string;
	promptTokens?: number;
	evalTokens?: number;
	totalDurationMs?: number;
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

export type ChatStreamEvent =
	| { type: 'thinking'; delta: string }
	| { type: 'content'; delta: string }
	| { type: 'done'; stats: ChatTurnStats }
	| { type: 'error'; error: string };
