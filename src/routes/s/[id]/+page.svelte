<script lang="ts">
import ChatView from '#lib/components/ChatView.svelte';
import type { PageData } from './$types';

let { data }: { data: PageData } = $props();

const title = $derived(
	data.sessions.find((item) => item.id === data.session.id)?.title ??
		data.session.title
);
</script>

<svelte:head>
	<title>{title} · gibstradamus</title>
</svelte:head>

{#key data.session.id}
	<ChatView session={data.session} status={data.status} />
{/key}
