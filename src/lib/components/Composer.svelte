<script lang="ts">
interface Props {
	value: string;
	isHero: boolean;
	isStreaming: boolean;
	selectedModel: string;
	models: string[];
	ollamaOk: boolean;
	onSend: () => void;
	onStop: () => void;
	onModelChange: (model: string) => void;
}

let {
	value = $bindable(),
	isHero,
	isStreaming,
	selectedModel,
	models,
	ollamaOk,
	onSend,
	onStop,
	onModelChange
}: Props = $props();

let textareaEl = $state<HTMLTextAreaElement | undefined>();
let isComposing = $state(false);

const canSend = $derived(value.trim().length > 0 && !isStreaming);
const placeholderText = $derived(
	isHero
		? 'Ask anything… (Enter to send, Shift+Enter for a new line)'
		: 'Message gibstradamus…'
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

function handleModelSelect(event: Event) {
	const target = event.currentTarget as HTMLSelectElement;
	onModelChange(target.value);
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
					aria-label={placeholderText}
					data-composer-input=""
					data-composer-composing={isComposing ? '' : undefined}
					oninput={resizeTextarea}
					onkeydown={handleKeydown}
					oncompositionstart={() => (isComposing = true)}
					oncompositionend={() => (isComposing = false)}
				></textarea>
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
				<span class="composer-connection-pill" title={ollamaOk ? 'Ollama connected' : 'Ollama offline'}>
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
					{#if models.length > 1}
						<select
							class="sm-conversation-input-bar-select"
							aria-label="Select Ollama model"
							value={selectedModel}
							disabled={isStreaming}
							onchange={handleModelSelect}
						>
							{#each models as model (model)}
								<option value={model}>{model}</option>
							{/each}
						</select>
					{:else}
						<span class="composer-model-label" title={selectedModel}>
							<svg class="sm-icon" width="14" height="14" aria-hidden="true">
								<use href="#sm-icon-data-outline-regular" />
							</svg>
							<span>{selectedModel}</span>
						</span>
					{/if}
				</div>

				<button
					type="button"
					class="sm-conversation-input-bar-primary"
					aria-label={isStreaming ? 'Stop generating' : 'Send message'}
					aria-busy={isStreaming}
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

	.composer-connection-pill {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		padding: 0 6px;
		color: var(--sm-alias-label-tertiary);
		font-size: 12px;
		line-height: 20px;
	}

	.composer-model-label {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		padding: 0 6px;
		color: var(--sm-alias-label-secondary);
		font-size: 12px;
		line-height: 20px;
		font-family: var(--sm-font-family-code);
	}
</style>
