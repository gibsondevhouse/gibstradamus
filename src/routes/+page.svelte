<script lang="ts">
import { appState } from '#lib/chat/app-state.svelte';
import ChatView from '#lib/components/ChatView.svelte';
import { afterNavigate } from '$app/navigation';
import type { PageData } from './$types';

let { data }: { data: PageData } = $props();

// Every arrival at / is a fresh session, even when the previous view was a
// new session that wrote its own /s/<id> URL in place.
let visit = $state(0);
afterNavigate((navigation) => {
	// Only a real arrival at / starts over. Going Back to close the settings
	// panel is also a navigation, but it lands on this session's own URL.
	if (navigation.to?.url.pathname === '/') visit += 1;
});

// After the first send this view is that session (its URL was replaced in place).
const title = $derived(
	data.sessions.find((item) => item.id === appState.currentSessionId)?.title ??
		'New session'
);
</script>

<svelte:head>
	<title>{title} · gibstradamus</title>
</svelte:head>

{#key visit}
	<ChatView session={null} status={data.status} />
{/key}
