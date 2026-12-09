<script lang="ts">
import type { ContextUsage } from '#lib/chat/context';

interface Props {
	value: string;
	isHero: boolean;
	isStreaming: boolean;
	/** Sending is paused (a full session, or a compaction in progress). */
	blocked?: boolean;
	/** The character's name, for the placeholder. */
	name: string;
	/** How full the model's context window is after the latest reply. */
	context: ContextUsage;
	ollamaOk: boolean;
	onSend: () => void;
	onStop: () => void;
}

let {
	value = $bindable(),
	isHero,
	isStreaming,
	blocked = false,
	name,
	context,
	ollamaOk,
	onSend,
	onStop
}: Props = $props();

let textareaEl = $state<HTMLTextAreaElement | undefined>();
let isComposing = $state(false);

const contextText = $derived(
	`${context.label} of context used: ${context.used.toLocaleString('en-US')} of ${context.window.toLocaleString('en-US')} tokens`
);
const canSend = $derived(value.trim().length > 0 && !isStreaming && !blocked);
const placeholderText = $derived(
	isHero
		? 'Ask anything… (Enter to send, Shift+Enter for a new line)'
		: `Message ${name}…`
);

function resizeTextarea() {
	if (!textareaEl) return;
	textareaEl.style.height = 'auto';
	textareaEl.style.height = `${textareaEl.scrollHeight}px`;
}

$effect(() => {
	// Re-run whenever value changes externally (e.g. cleared on send).
	void value;
	resizeTextarea();
});

/** Moves focus to the message box (after navigation, or from the skip link). */
export function focus() {
	textareaEl?.focus();
}

function handleKeydown(event: KeyboardEvent) {
	if (event.key === 'Enter' && !event.shiftKey && !isComposing) {
		event.preventDefault();
		if (isStreaming) {
			return;
		}
		if (canSend) {
			onSend();
		}
	}
}

function handlePrimaryClick() {
	if (isStreaming) {
		onStop();
	} else if (canSend) {
		onSend();
	}
}
</script>

<div class="sm-conversation-input-bar" class:sm-conversation-input-bar-hero={isHero}>
	<div tabindex="-1" class="sm-conversation-input-bar-card" data-composer-card="">
		<div class="sm-conversation-input-bar-scroll" data-input-scroll="">
			<div class="sm-conversation-input-bar-grow">
				<textarea
					bind:this={textareaEl}
					bind:value
					rows={isHero ? 2 : 1}
					class="sm-conversation-input-bar-input composer-textarea"
					id="composer-input"
					aria-label="Message"
					aria-describedby="composer-hint"
					data-composer-input=""
					data-composer-composing={isComposing ? '' : undefined}
					oninput={resizeTextarea}
					onkeydown={handleKeydown}
					oncompositionstart={() => (isComposing = true)}
					oncompositionend={() => (isComposing = false)}
				></textarea>
				<span id="composer-hint" class="sm-chat-accessibility-visually-hidden">
					Enter sends. Shift and Enter adds a new line.
				</span>
				{#if value.length === 0 && !isComposing}
					<div
						aria-hidden="true"
						class="sm-conversation-input-bar-placeholder"
						data-composer-placeholder=""
					>
						{placeholderText}
					</div>
				{/if}
			</div>
		</div>

		<div class="sm-conversation-input-bar-row">
			<div class="sm-conversation-input-bar-tools">
				<span class="composer-connection-pill" role="status" title={ollamaOk ? 'Ollama connected' : 'Ollama offline'}>
					<span
						class="sm-state-dot"
						data-state={ollamaOk ? 'done' : 'error'}
						style="width: 10px; height: 10px"
						aria-hidden="true"
					></span>
					<span>{ollamaOk ? 'Ollama local' : 'Ollama offline'}</span>
				</span>
			</div>

			<div class="sm-conversation-input-bar-trailing">
				<div class="sm-conversation-input-bar-standard-controls">
					<div
						class="context-meter"
						data-level={context.level}
						role="meter"
						aria-label="Context used"
						aria-valuemin="0"
						aria-valuemax="100"
						aria-valuenow={context.percent}
						aria-valuetext={contextText}
						title={contextText}
					>
						<span class="sm-conversation-context-meter-bar context-bar" aria-hidden="true">
							{#if context.used > 0}
								<span
									class="sm-conversation-context-meter-segment context-fill"
									style:width={`${context.percent}%`}
								></span>
							{/if}
						</span>
						<span class="context-percent">{context.label}</span>
					</div>
				</div>

				<button
					type="button"
					class="sm-conversation-input-bar-primary"
					aria-label={isStreaming ? 'Stop generating' : 'Send message'}
					disabled={!isStreaming && !canSend}
					onclick={handlePrimaryClick}
				>
					<svg class="sm-icon" width="16" height="16" aria-hidden="true">
						<use
							href={isStreaming
								? '#sm-icon-stop-fill-regular'
								: '#sm-icon-send-outline-medium'}
						/>
					</svg>
				</button>
			</div>
		</div>
	</div>

	<div class="sm-conversation-input-bar-dock" data-composer-dock=""></div>
</div>

<style>
	.composer-textarea {
		display: block;
		width: 100%;
		border: 0;
		margin: 0;
		background: transparent;
		resize: none;
		overflow: hidden;
	}

	.sm-conversation-input-bar-hero .composer-textarea {
		min-height: 52px;
	}

	/* The card is the field, so it wears the ring when the keyboard lands in it.
	   Pointer focus keeps the caret alone, as the design system has it. */
	:global(html[data-input-modality='keyboard'])
		.sm-conversation-input-bar-card:has(.composer-textarea:focus-visible) {
		outline: var(--sm-focus-ring-width) solid
			var(--sm-focus-ring-color, var(--sm-alias-state-business-primary));
		outline-offset: 1px;
	}

	.composer-connection-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 6px;
		color: var(--sm-alias-label-tertiary);
		font-size: calc(var(--sm-content-font-size-secondary, 13px) - 1px);
		line-height: calc(20px + var(--sm-content-font-delta-secondary, 0px));
	}

	/* The design system's context meter as an inline readout: its 4px bar and
	   the trigger's small tabular type. */
	.context-meter {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		padding: 0 6px;
		color: var(--sm-alias-label-tertiary);
		font-size: calc(var(--sm-content-font-size-secondary, 13px) - 1px);
		line-height: calc(20px + var(--sm-content-font-delta-secondary, 0px));
		font-variant-numeric: tabular-nums;
	}

	.context-bar {
		width: 56px;
		margin: 0;
	}

	.context-fill {
		min-width: 2px;
		border-radius: 999px;
		transition: width var(--sm-duration-base) var(--sm-ease-out-quint);
	}

	.context-percent {
		min-width: 3ch;
		text-align: end;
	}

	/* Nearly full and full say so in the number's ink as well as the bar. */
	.context-meter[data-level='high'] {
		color: var(--sm-alias-state-warn-primary);
		--meter-tint: var(--sm-alias-state-warn-primary);
	}

	.context-meter[data-level='full'] {
		color: var(--sm-alias-state-error-primary);
		--meter-tint: var(--sm-alias-state-error-primary);
	}

	@media (prefers-reduced-motion: reduce) {
		.context-fill {
			transition: none;
		}
	}
</style>
