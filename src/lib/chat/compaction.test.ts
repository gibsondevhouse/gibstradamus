import { describe, expect, it } from 'vitest';
import type { ChatMessage, Compaction } from '#lib/types';
import {
	buildSummaryPrompt,
	messagesAfter,
	pickCut,
	summaryPreamble
} from './compaction';

const turn = (
	id: string,
	role: ChatMessage['role'],
	content = id,
	status: ChatMessage['status'] = 'done'
): ChatMessage => ({ id, role, content, status, createdAt: 0 });

const session = [
	turn('u1', 'user'),
	turn('a1', 'assistant'),
	turn('u2', 'user'),
	turn('a2', 'assistant'),
	turn('u3', 'user'),
	turn('a3', 'assistant')
];

describe('pickCut', () => {
	it('keeps the last two exchanges and summarizes what is before them', () => {
		expect(pickCut(session)).toBe(2);
		expect(session.slice(pickCut(session)).map((m) => m.id)).toEqual([
			'u2',
			'a2',
			'u3',
			'a3'
		]);
	});

	it('finds nothing to compact in a session of two exchanges or fewer', () => {
		expect(pickCut(session.slice(0, 4))).toBe(0);
		expect(pickCut(session.slice(0, 1))).toBe(0);
		expect(pickCut([])).toBe(0);
	});

	it('counts exchanges by user messages, so a retried reply does not shift it', () => {
		const withFailure = [
			...session,
			turn('u4', 'user'),
			turn('a4', 'assistant', '', 'error')
		];
		expect(withFailure[pickCut(withFailure)].id).toBe('u3');
	});
});

describe('messagesAfter', () => {
	const compaction: Compaction = {
		afterMessageId: 'a1',
		summary: 's',
		messageCount: 2,
		createdAt: 1
	};

	it('returns everything when nothing has been compacted', () => {
		expect(messagesAfter(session, null)).toBe(session);
	});

	it('returns only the messages after the marker', () => {
		expect(messagesAfter(session, compaction).map((m) => m.id)).toEqual([
			'u2',
			'a2',
			'u3',
			'a3'
		]);
	});

	it('returns everything if the marker is gone', () => {
		expect(
			messagesAfter(session, { ...compaction, afterMessageId: 'zz' })
		).toBe(session);
	});
});

describe('buildSummaryPrompt', () => {
	it('labels each side, skips failed and empty replies, and carries an earlier summary', () => {
		const prompt = buildSummaryPrompt(
			[
				turn('u1', 'user', 'How do I proof dough?'),
				turn('a1', 'assistant', '', 'error'),
				turn('a2', 'assistant', 'Somewhere warm.')
			],
			'They bake on weekends.'
		);
		expect(prompt[0].role).toBe('system');
		expect(prompt[1].content).toBe(
			'Summary of what came before this part:\nThey bake on weekends.\n\nConversation:\n\nPerson: How do I proof dough?\n\nAssistant: Somewhere warm.'
		);
	});
});

describe('summaryPreamble', () => {
	it('tells the model the summary stands in for what it no longer has', () => {
		expect(summaryPreamble('  They bake.  ')).toMatch(
			/no longer have word for word:\nThey bake\.$/
		);
	});
});
