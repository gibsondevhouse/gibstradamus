<script lang="ts">
import CodeBlock from '#lib/components/CodeBlock.svelte';
import {
	createStreamingMarkdown,
	splitMarkdownSegments
} from '#lib/utils/markdown';

interface Props {
	content: string;
	isStreaming?: boolean;
	/** compact: the design system's tighter variant, used for thinking. */
	variant?: 'default' | 'compact';
}

let { content, isStreaming = false, variant = 'default' }: Props = $props();

// While text is arriving, finished blocks are rendered once and kept; the
// finished reply gets one exact render.
const streaming = createStreamingMarkdown();
const segments = $derived(
	isStreaming ? streaming.render(content) : splitMarkdownSegments(content)
);
</script>

<div
	class="sm-markdown-text-markdown"
	class:sm-markdown-text-compact={variant === 'compact'}
	data-markdown-variant={variant === 'compact' ? 'compact' : undefined}
	data-text-interaction-source=""
>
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

<style>
	/* Task lists: the to-do panel's state dots in place of bullets, centred on
	   the first line of each item. */
	.sm-markdown-text-markdown :global(ul:has(> li.md-task-item)) {
		padding-inline-start: 0;
		list-style: none;
	}

	.sm-markdown-text-markdown :global(li.md-task-item) {
		position: relative;
		padding-inline-start: 22px;
	}

	.sm-markdown-text-markdown :global(li.md-task-item::marker) {
		content: none;
	}

	.sm-markdown-text-markdown :global(.md-task-mark) {
		position: absolute;
		left: 2px;
		/* Half the line height, less half the dot. */
		top: calc(0.5lh - 5px);
		width: 10px;
		height: 10px;
	}

	.sm-markdown-text-markdown :global(li.md-task-item[data-checked]) {
		color: var(--sm-alias-label-secondary);
	}
</style>
