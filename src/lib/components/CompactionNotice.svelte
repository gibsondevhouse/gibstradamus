<script lang="ts">
import type { Compaction } from '#lib/types';

interface Props {
	compaction: Compaction;
}

let { compaction }: Props = $props();

let open = $state(false);
</script>

<!-- Marks where the model's word-for-word memory now starts. Everything above
     it is still on screen and searchable; the model has the summary instead. -->
<div class="sm-chat-view-flow-item" data-chat-flow-kind="compaction">
	<div class="sm-chat-message-item-compaction-row">
		<button
			type="button"
			class="sm-chat-message-item-compaction-button"
			aria-expanded={open}
			aria-controls="compaction-summary"
			onclick={() => (open = !open)}
		>
			<span class="sm-chat-message-item-compaction-leading" aria-hidden="true">
				<span class="sm-chat-message-item-compaction-context-icon">
					<svg class="sm-icon" width="16" height="16" aria-hidden="true">
						<use href="#sm-icon-context-injection-outline-regular" />
					</svg>
				</span>
				<span class="sm-chat-message-item-compaction-open-icon">
					<svg class="sm-icon" width="16" height="16" aria-hidden="true">
						<use
							href={open
								? '#sm-icon-chevron-down-outline-regular'
								: '#sm-icon-chevron-right-outline-regular'}
						/>
					</svg>
				</span>
			</span>
			<span class="sm-chat-message-item-compaction-title">Context compacted</span>
			<span class="sm-chat-message-item-compaction-sep" aria-hidden="true"></span>
			<span class="sm-chat-message-item-compaction-summary">
				{compaction.messageCount}
				{compaction.messageCount === 1 ? 'message' : 'messages'} above are now a summary
			</span>
		</button>
	</div>
	{#if open}
		<div id="compaction-summary" class="summary">
			<p class="summary-label">What the model was given in their place</p>
			<p class="summary-text">{compaction.summary}</p>
		</div>
	{/if}
</div>

<style>
	.summary {
		padding: 6px 0 4px 24px;
	}

	.summary-label {
		margin: 0 0 4px;
		color: var(--sm-alias-label-tertiary);
		font-size: calc(var(--sm-content-font-size-secondary, 13px) - 1px);
		line-height: calc(18px + var(--sm-content-font-delta-secondary, 0px));
	}

	.summary-text {
		margin: 0;
		color: var(--sm-alias-label-secondary);
		font-size: var(--sm-content-font-size-secondary, 13px);
		line-height: calc(20px + var(--sm-content-font-delta-secondary, 0px));
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
