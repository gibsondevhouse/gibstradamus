<script lang="ts">
import MarkdownContent from '#lib/components/MarkdownContent.svelte';
import type { ChatMessage, Settings } from '#lib/types';
import { formatMessageTime } from '#lib/utils/time';
import {
	describeTurnError,
	formatDuration,
	thinkingSummary
} from '#lib/utils/turn';
import { page } from '$app/state';

interface Props {
	message: ChatMessage;
	isLatest?: boolean;
	/** Present on the latest reply: retry a failure or regenerate the reply. */
	onRetry?: () => void;
}

let { message, isLatest = false, onRetry }: Props = $props();

const characterName = $derived(
	(page.data.settings as Settings | undefined)?.name ?? 'gibstradamus'
);

let copied = $state(false);
let thinkingOpen = $state(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const formattedTime = $derived(formatMessageTime(message.createdAt));
const isStreaming = $derived(message.status === 'streaming');
const hasThinking = $derived(
	Boolean(message.thinking && message.thinking.trim().length > 0)
);
/** The model is still reasoning: thinking has arrived, the reply has not. */
const isThinking = $derived(isStreaming && hasThinking && !message.content);
const summary = $derived(thinkingSummary(message.thinking ?? '', isThinking));
// The server reports how long the model thought once the turn ends; until
// then, time it here so the row can say so as soon as the reply starts.
let thinkingStartedAt: number | undefined;
let localThinkingMs = $state<number | undefined>(undefined);
$effect(() => {
	if (isThinking) {
		thinkingStartedAt ??= Date.now();
	} else if (thinkingStartedAt !== undefined && localThinkingMs === undefined) {
		localThinkingMs = Date.now() - thinkingStartedAt;
	}
});
const thinkingTitle = $derived.by(() => {
	if (isThinking) return 'Thinking';
	const ms = message.stats?.thinkingMs ?? localThinkingMs;
	return ms ? `Thought for ${formatDuration(ms)}` : 'Thought';
});
const failure = $derived(
	message.status === 'error' ? describeTurnError(message.error ?? '') : null
);

// The running row's clock: whole seconds since this turn started.
let elapsedSeconds = $state(0);
$effect(() => {
	if (!isStreaming) return;
	const started = message.createdAt;
	const tick = () => {
		elapsedSeconds = Math.max(0, Math.floor((Date.now() - started) / 1000));
	};
	tick();
	const timer = setInterval(tick, 1000);
	return () => clearInterval(timer);
});
const runningLabel = $derived.by(() => {
	if (elapsedSeconds < 2) return 'Working';
	const time = formatDuration(elapsedSeconds * 1000);
	// Nothing back yet after a few seconds usually means the model is loading.
	const waiting = elapsedSeconds >= 5 && !hasThinking && !message.content;
	return waiting ? `Waiting for Ollama for ${time}` : `Working for ${time}`;
});

async function handleCopy() {
	const textToCopy = message.content || message.thinking || '';
	if (!textToCopy) return;
	try {
		await navigator.clipboard.writeText(textToCopy);
		copied = true;
		clearTimeout(copyTimer);
		copyTimer = setTimeout(() => {
			copied = false;
		}, 1000);
	} catch {
		// Clipboard write denied; leave button idle.
	}
}
</script>

{#if message.role === 'user'}
	<div
		class="sm-chat-view-flow-item"
		data-chat-flow-kind="user"
		data-chat-node-key={message.id}
	>
		<h2 class="sm-chat-accessibility-visually-hidden">You said</h2>
		<div class="sm-chat-message-item-user-row">
			<div class="sm-chat-message-item-user-stack">
				<div
					class="sm-user-message-bubble"
					data-message-bubble=""
					data-text-interaction-source=""
				>
					<span class="sm-conversation-user-text">
						<span class="sm-user-text-plain-run">{message.content}</span>
					</span>
				</div>
			</div>
			<div class="sm-chat-message-icon-actions" data-clock="start">
				<span class="sm-chat-message-icon-actions-time-start">{formattedTime}</span>
				<button
					type="button"
					class="sm-chat-message-icon-actions-action"
					aria-label={copied ? 'Copied' : 'Copy message'}
					title={copied ? 'Copied' : 'Copy'}
					onclick={handleCopy}
				>
					<svg class="sm-icon" width="16" height="16" aria-hidden="true">
						<use
							href={copied
								? '#sm-icon-check-outline-regular'
								: '#sm-icon-copy-outline-regular'}
						/>
					</svg>
				</button>
			</div>
		</div>
	</div>
{:else}
	{#if hasThinking}
		<div
			class="sm-chat-view-flow-item"
			data-chat-flow-kind="assistant-step"
			data-chat-group-part="reasoning"
			data-chat-node-key={`${message.id}-reasoning`}
		>
			<div class="sm-chat-assistant-markdown">
				<div class="sm-chat-assistant-markdown-body">
					<div class="sm-chat-assistant-markdown-reasoning">
						<div
							class="sm-chat-reasoning-row"
							data-variant="think"
							data-state={isThinking ? 'running' : 'ok'}
							data-preview={thinkingOpen ? undefined : ''}
							data-expanded={thinkingOpen ? '' : undefined}
						>
							<div class="sm-disclosure-row" data-open={thinkingOpen ? '' : undefined}>
								<div class="sm-disclosure-row-header" data-disclosure-header="">
									<button
										type="button"
										class="sm-disclosure-row-row sm-chat-reasoning-row-row reasoning-toggle"
										data-disclosure-row=""
										data-expandable=""
										aria-expanded={thinkingOpen}
										aria-controls={`${message.id}-thinking`}
										onclick={() => (thinkingOpen = !thinkingOpen)}
									>
										<span class="sm-disclosure-row-leading sm-chat-reasoning-row-leading">
											<span class="sm-disclosure-row-icon-idle">
												<svg class="sm-icon" width="14" height="14" aria-hidden="true">
													<use href="#sm-icon-think-outline-regular" />
												</svg>
											</span>
											<svg
												class="sm-icon sm-disclosure-row-chevron-hover"
												width="14"
												height="14"
												aria-hidden="true"
											>
												<use
													href={thinkingOpen
														? '#sm-icon-chevron-down-outline-regular'
														: '#sm-icon-chevron-right-outline-regular'}
												/>
											</svg>
										</span>
										<span class="sm-text-shimmer">
											<span class="sm-text-shimmer-content">
												<span
													class="sm-text-shimmer-text sm-disclosure-row-title sm-chat-reasoning-row-title reasoning-title"
												>
													{thinkingTitle}
												</span>
												{#if !thinkingOpen && summary}
													<span
														class="sm-chat-reasoning-row-separator"
														data-shimmer-decoration=""
														aria-hidden="true"
													></span>
													<span class="sm-chat-reasoning-row-summary">
														<span class="sm-chat-reasoning-row-summary-text">
															{summary}
														</span>
													</span>
												{/if}
											</span>
										</span>
									</button>
								</div>
								{#if thinkingOpen}
									<div
										id={`${message.id}-thinking`}
										class="sm-chat-reasoning-row-think-body thinking-body"
										data-text-interaction-source=""
									>
										<MarkdownContent
											content={message.thinking ?? ''}
											variant="compact"
											isStreaming={isThinking}
										/>
									</div>
								{/if}
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	{/if}

	{#if message.content}
		<div
			class="sm-chat-view-flow-item"
			data-chat-group-part="response"
			data-chat-flow-kind="assistant-step"
			data-chat-node-key={message.id}
		>
			<h2 class="sm-chat-accessibility-visually-hidden">{characterName} replied</h2>
			<div class="sm-chat-assistant-markdown">
				<div class="sm-chat-assistant-markdown-body">
					<MarkdownContent content={message.content} {isStreaming} />
				</div>
			</div>
		</div>
	{/if}

	{#if failure}
		<div
			class="sm-chat-view-flow-item turn-error-item"
			data-chat-flow-kind="turn-error"
			data-chat-node-key={`${message.id}-error`}
		>
			<div class="sm-chat-message-item-turn-error-row" role="alert">
				<span
					class="sm-state-dot sm-chat-message-item-turn-error-dot"
					data-state="error"
					style="width: 10px; height: 10px"
					aria-hidden="true"
				></span>
				<div class="sm-chat-message-item-turn-error-copy">
					<span class="sm-chat-message-item-turn-error-title">{failure.title}</span>
					<span class="sm-chat-message-item-turn-error-message">{failure.message}</span>
				</div>
				{#if onRetry}
					<button
						type="button"
						class="sm-button sm-button-outline sm-button-sm retry-action"
						onclick={onRetry}
					>
						Retry
					</button>
				{/if}
				{#if failure.detail}
					<code class="sm-chat-message-item-turn-error-code error-detail" title={failure.detail}>
						{failure.detail}
					</code>
				{/if}
			</div>
		</div>
	{/if}

	{#if isStreaming}
		<div class="sm-chat-view-running" data-chat-running="">
			<span
				class="sm-chat-accessibility-visually-hidden"
				role="status"
				aria-live="polite"
				aria-atomic="true"
			>
				Working
			</span>
			<span class="sm-chat-view-running-divider" aria-hidden="true"></span>
			<span class="sm-chat-view-running-content" aria-hidden="true">
				<span class="sm-chat-view-running-icon">
					<svg
						class="sm-icon sm-chat-view-running-mark-still"
						width="14"
						height="14"
						aria-hidden="true"
					>
						<use href="#sm-icon-sparkle-regular" />
					</svg>
				</span>
				<span class="sm-text-shimmer sm-chat-view-running-text" data-shimmer="true">
					<span class="sm-text-shimmer-content">
						<span class="sm-text-shimmer-text">{runningLabel}</span>
					</span>
					<span class="sm-text-shimmer-decoration" inert>
						<span class="sm-text-shimmer-sweep">
							<span class="sm-text-shimmer-content sm-text-shimmer-highlight">
								<span class="sm-text-shimmer-text" data-shimmer-text={runningLabel}></span>
							</span>
						</span>
					</span>
				</span>
			</span>
		</div>
	{:else}
		<div
			class="sm-chat-view-flow-item"
			data-chat-flow-kind="turn-tail"
			data-chat-node-key={`${message.id}-tail`}
		>
			<div
				class="sm-chat-turn-tail-node-view"
				data-actions-reveal={isLatest || message.status === 'stopped'
					? 'always'
					: 'hover'}
			>
				<div
					class="sm-chat-message-icon-actions sm-chat-turn-tail-node-view-actions"
					data-clock="end"
				>
					{#if message.content}
						<button
							type="button"
							class="sm-chat-message-icon-actions-action"
							aria-label={copied ? 'Copied' : 'Copy reply'}
							title={copied ? 'Copied' : 'Copy'}
							onclick={handleCopy}
						>
							<svg class="sm-icon" width="16" height="16" aria-hidden="true">
								<use
									href={copied
										? '#sm-icon-check-outline-regular'
										: '#sm-icon-copy-outline-regular'}
								/>
							</svg>
						</button>
					{/if}
					{#if onRetry && message.status !== 'error'}
						<button
							type="button"
							class="sm-chat-message-icon-actions-action"
							aria-label="Regenerate reply"
							title="Regenerate"
							onclick={onRetry}
						>
							<svg class="sm-icon" width="16" height="16" aria-hidden="true">
								<use href="#sm-icon-refresh-outline-regular" />
							</svg>
						</button>
					{/if}
					<span class="sm-chat-message-icon-actions-end-info tail-info">
						{#if message.status === 'stopped'}
							<span class="sm-chat-message-icon-actions-time-end">Stopped</span>
						{/if}
						{#if message.stats?.evalTokens}
							<span
								class="sm-chat-message-icon-actions-time-end"
								title="Tokens in this reply"
							>
								{message.stats.evalTokens.toLocaleString('en-US')} tokens
							</span>
						{/if}
						<span class="sm-chat-message-icon-actions-time-end">{formattedTime}</span>
					</span>
				</div>
				<span class="sm-chat-accessibility-visually-hidden" role="status">
					{copied ? 'Copied' : ''}
				</span>
			</div>
		</div>
	{/if}
{/if}

<style>
	/* The disclosure row as a real button: drop the UA chrome, keep the row. */
	.reasoning-toggle {
		width: 100%;
		border: 0;
		padding: 0;
		background: transparent;
		font: inherit;
		text-align: left;
	}

	.reasoning-title {
		font-variant-numeric: tabular-nums;
	}

	/* Open, the row shows its chevron at rest: it is the way back. */
	.sm-chat-reasoning-row[data-expanded] .sm-disclosure-row-icon-idle {
		opacity: 0;
	}

	.sm-chat-reasoning-row[data-expanded] .sm-disclosure-row-chevron-hover {
		opacity: 1;
	}

	/* Thinking reads one tier under the reply, as the row's summary does. */
	.thinking-body {
		color: var(--sm-alias-label-secondary);
		font-size: var(--sm-content-font-size-secondary, 13px);
		line-height: calc(20px + var(--sm-content-font-delta-secondary, 0px));
		overflow-wrap: anywhere;
	}

	.thinking-body :global(.sm-markdown-text-markdown) {
		font-size: inherit;
		line-height: inherit;
		color: inherit;
	}

	/* A failure closes the turn, so it takes the response gap, not the row gap. */
	.turn-error-item {
		--sm-chat-flow-gap: 12px;
	}

	/* The raw cause sits under the message, so a long one never squeezes it. */
	.error-detail {
		grid-column: 2;
		min-width: 0;
		line-height: inherit;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	/* Beside the title line; the row's own 20px line sets the rhythm. */
	.retry-action {
		grid-column: 3;
		grid-row: 1;
		margin-block: -4px;
	}

	.tail-info {
		font-variant-numeric: tabular-nums;
	}
</style>
