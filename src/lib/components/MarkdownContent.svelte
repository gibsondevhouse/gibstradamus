<script lang="ts">
import CodeBlock from '#lib/components/CodeBlock.svelte';
import { splitMarkdownSegments } from '#lib/utils/markdown';

interface Props {
	content: string;
	isStreaming?: boolean;
}

let { content, isStreaming = false }: Props = $props();

const segments = $derived(splitMarkdownSegments(content));
</script>

<div class="sm-markdown-text-markdown" data-text-interaction-source="">
	{#each segments as segment, index (index)}
		{#if segment.kind === 'code'}
			<CodeBlock
				code={segment.code}
				lang={segment.lang}
				isStreaming={isStreaming && index === segments.length - 1}
			/>
		{:else}
			<!-- Trusted: marked output with raw HTML escaped, links allowlisted, then DOMPurify (src/lib/utils/markdown.ts). -->
			{@html segment.html}
		{/if}
	{/each}
</div>
