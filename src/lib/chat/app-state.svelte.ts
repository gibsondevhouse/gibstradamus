import { SvelteSet } from 'svelte/reactivity';
import type { ContextUsage } from '#lib/chat/context';

/**
 * Client state shared by the sidebar and the chat view. The open session is
 * tracked here rather than read from the URL because a new session's URL is
 * written with replaceState mid-stream, without a navigation.
 */
export const appState = $state({
	currentSessionId: null as string | null,
	/** Asks the sidebar to open its search field (from a shortcut or the rail). */
	searchRequest: 0,
	/** The open session's context usage, for the settings panel. */
	context: null as ContextUsage | null
});

/** Sessions this tab is streaming a reply for right now. */
export const streamingSessions = new SvelteSet<string>();
