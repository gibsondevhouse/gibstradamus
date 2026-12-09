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

export type TraitName = 'warmth' | 'formality' | 'directness' | 'length';
export type TraitLevel = 'low' | 'mid' | 'high';

/** The one character's settings, and how a full session is handled. */
export interface Settings {
	/** What the character is called in the conversation. */
	name: string;
	/** The line shown on an empty session. */
	greeting: string;
	/** Free-text description of who the character is. */
	personality: string;
	/** Standing notes about the owner. */
	about: string;
	traits: Record<TraitName, TraitLevel>;
	/** When a session fills the window: stop and ask, or compact by itself. */
	whenFull: 'ask' | 'compact';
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

/** A summary standing in for the start of a session. */
export interface Compaction {
	/** The last message the summary covers; the model gets what follows it. */
	afterMessageId: string;
	summary: string;
	/** How many messages the summary replaced. */
	messageCount: number;
	createdAt: number;
}

export interface SessionDetail extends SessionSummary {
	messages: ChatMessage[];
	/** The latest compaction, if this session has been compacted. */
	compaction: Compaction | null;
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
