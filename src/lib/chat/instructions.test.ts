import { describe, expect, it } from 'vitest';
import type { Settings } from '#lib/types';
import {
	composeInstructions,
	DEFAULT_SETTINGS,
	estimateTokens,
	TRAIT_NAMES,
	TRAITS
} from './instructions';

const withSettings = (patch: Partial<Settings>): Settings => ({
	...DEFAULT_SETTINGS,
	...patch,
	traits: { ...DEFAULT_SETTINGS.traits, ...patch.traits }
});

describe('composeInstructions', () => {
	it('says nothing for an untouched character', () => {
		expect(composeInstructions(DEFAULT_SETTINGS)).toBe('');
	});

	it('gives each dial one instruction at either end and none in the middle', () => {
		for (const trait of TRAIT_NAMES) {
			const at = (level: 'low' | 'mid' | 'high') =>
				composeInstructions(
					withSettings({
						traits: { ...DEFAULT_SETTINGS.traits, [trait]: level }
					})
				);
			expect(at('low')).toBe(TRAITS[trait].low);
			expect(at('high')).toBe(TRAITS[trait].high);
			expect(at('mid')).toBe('');
		}
	});

	it('orders name, dials, personality, then what it knows about you', () => {
		const text = composeInstructions(
			withSettings({
				name: 'Ada',
				personality: '  A patient tutor.  ',
				about: 'I am learning Rust.',
				traits: { ...DEFAULT_SETTINGS.traits, warmth: 'high', length: 'low' }
			})
		);
		expect(text).toBe(
			[
				'Your name is Ada.',
				'Be warm and encouraging. Keep answers brief.',
				'A patient tutor.',
				'About the person you are talking with:\nI am learning Rust.'
			].join('\n\n')
		);
	});

	it('does not announce the default name', () => {
		expect(composeInstructions(withSettings({ personality: 'Dry wit.' }))).toBe(
			'Dry wit.'
		);
	});
});

describe('estimateTokens', () => {
	it('counts about four characters a token', () => {
		expect(estimateTokens('')).toBe(0);
		expect(estimateTokens('abcd')).toBe(1);
		expect(estimateTokens('abcde')).toBe(2);
	});
});
