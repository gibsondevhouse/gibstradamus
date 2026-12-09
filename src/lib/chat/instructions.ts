import type { Settings, TraitLevel, TraitName } from '#lib/types';

export const DEFAULT_NAME = 'gibstradamus';

export const DEFAULT_SETTINGS: Settings = {
	name: DEFAULT_NAME,
	greeting: '',
	personality: '',
	about: '',
	traits: { warmth: 'mid', formality: 'mid', directness: 'mid', length: 'mid' },
	whenFull: 'ask'
};

/** How each dial reads in the panel, and what its two ends tell the model. */
export const TRAITS: Record<
	TraitName,
	{ label: string; stops: [string, string, string]; low: string; high: string }
> = {
	warmth: {
		label: 'Warmth',
		stops: ['Reserved', 'Balanced', 'Warm'],
		low: 'Keep a reserved, matter-of-fact tone.',
		high: 'Be warm and encouraging.'
	},
	formality: {
		label: 'Formality',
		stops: ['Casual', 'Balanced', 'Formal'],
		low: 'Write casually, the way you would to a friend.',
		high: 'Write formally and precisely.'
	},
	directness: {
		label: 'Directness',
		stops: ['Exploratory', 'Balanced', 'Blunt'],
		low: 'Talk through the options and trade-offs before settling on an answer.',
		high: 'Lead with the answer and be blunt. Skip preamble and hedging.'
	},
	length: {
		label: 'Answer length',
		stops: ['Brief', 'Balanced', 'Thorough'],
		low: 'Keep answers brief.',
		high: 'Give thorough, detailed answers.'
	}
};

export const TRAIT_NAMES = Object.keys(TRAITS) as TraitName[];
export const TRAIT_LEVELS: TraitLevel[] = ['low', 'mid', 'high'];

/**
 * The standing instructions the character's settings produce, sent as the
 * system message. Untouched settings produce nothing, so a default character
 * costs no tokens and changes nothing about how the model answers.
 */
export function composeInstructions(settings: Settings): string {
	const parts: string[] = [];

	const name = settings.name.trim();
	if (name && name !== DEFAULT_NAME) {
		parts.push(`Your name is ${name}.`);
	}

	const traits = TRAIT_NAMES.map((trait) => {
		const level = settings.traits[trait];
		return level === 'mid' ? '' : TRAITS[trait][level];
	}).filter(Boolean);
	if (traits.length > 0) parts.push(traits.join(' '));

	const personality = settings.personality.trim();
	if (personality) parts.push(personality);

	const about = settings.about.trim();
	if (about) {
		parts.push(`About the person you are talking with:\n${about}`);
	}

	return parts.join('\n\n');
}

/**
 * A rough token count for text the model has not seen yet: about four
 * characters a token for English. The context meter uses Ollama's real counts;
 * this is only for showing what a setting will cost before it is used.
 */
export function estimateTokens(text: string): number {
	return Math.ceil(text.length / 4);
}
