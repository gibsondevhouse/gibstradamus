<script lang="ts">
import MarkdownContent from '#lib/components/MarkdownContent.svelte';
import type { ChatMessage } from '#lib/types';
import { formatMessageTime } from '#lib/utils/time';

interface Props {
	message: ChatMessage;
	isLatest?: boolean;
}

let { message, isLatest = false }: Props = $props();

let copied = $state(false);
let thinkingOpen = $state(false);
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const formattedTime = $derived(formatMessageTime(message.createdAt));
const isStreaming = $derived(message.status === 'streaming');
const hasThinking = $derived(
	Boolean(message.thinking && message.thinking.trim().length > 0)
);
const thinkingSummary = $derived.by(() => {
	if (!message.thinking) return '';
	const singleLine = message.thinking.replace(/\s+/g, ' ').trim();
	return singleLine.length > 140 ? `${singleLine.slice(0, 140)}…` : singleLine;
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
	<div
		class="sm-chat-view-flow-item"
		data-chat-group-part="response"
		data-chat-flow-kind="assistant-step"
		data-chat-node-key={message.id}
	>
		<div class="sm-chat-assistant-markdown">
			<div class="sm-chat-assistant-markdown-body">
				{#if hasThinking}
					<div class="sm-chat-assistant-markdown-reasoning">
						<div
							class="sm-chat-reasoning-row"
							data-variant="think"
							data-state={isStreaming && !message.content ? 'running' : 'ok'}
							data-preview={thinkingOpen ? undefined : ''}
						>
							<div class="sm-disclosure-row">
								<div class="sm-disclosure-row-header" data-disclosure-header="">
									<button
										type="button"
										class="sm-disclosure-row-row sm-chat-reasoning-row-row"
										data-disclosure-row=""
										data-expandable=""
										aria-expanded={thinkingOpen}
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
												<span class="sm-text-shimmer-text sm-disclosure-row-title sm-chat-reasoning-row-title">
													{isStreaming && !message.content ? 'Thinking' : 'Thought'}
												</span>
												{#if !thinkingOpen && thinkingSummary}
													<span
														class="sm-chat-reasoning-row-separator"
														data-shimmer-decoration=""
														aria-hidden="true"
													></span>
													<span class="sm-chat-reasoning-row-summary">
														<span class="sm-chat-reasoning-row-summary-text">
															{thinkingSummary}
														</span>
													</span>
												{/if}
											</span>
										</span>
									</button>
								</div>
								{#if thinkingOpen}
									<div class="sm-chat-reasoning-row-body">
										<p class="thinking-plain">{message.thinking}</p>
									</div>
								{/if}
							</div>
						</div>
					</div>
				{/if}

				{#if message.content}
					<MarkdownContent content={message.content} {isStreaming} />
				{:else if isStreaming && !hasThinking}
					<div class="sm-chat-assistant-markdown-streaming-status">
						<span class="sm-conversation-input-bar-pending" aria-hidden="true"></span>
						<span>Thinking…</span>
					</div>
				{/if}

				{#if message.status === 'stopped'}
					<span class="sm-chat-assistant-markdown-stopped">Stopped</span>
				{/if}

				{#if message.status === 'error' && message.error}
					<div class="sm-conversation-input-bar-notice" role="alert">
						{message.error}
					</div>
				{/if}
			</div>
		</div>
	</div>

	{#if !isStreaming}
		<div
			class="sm-chat-view-flow-item"
			data-chat-flow-kind="turn-tail"
			data-chat-node-key={`${message.id}-tail`}
		>
			<div
				class="sm-chat-turn-tail-node-view"
				data-actions-reveal={isLatest ? 'always' : 'hover'}
			>
				<div class="sm-chat-message-icon-actions sm-chat-turn-tail-node-view-actions" data-clock="end">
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
					<span class="sm-chat-message-icon-actions-end-info">
						{#if message.stats?.evalTokens}
							<span class="sm-chat-message-icon-actions-time-end">
								{message.stats.evalTokens} tok
							</span>
						{/if}
						<span class="sm-chat-message-icon-actions-time-end">
							{message.status === 'stopped' ? 'Stopped' : formattedTime}
						</span>
					</span>
				</div>
			</div>
		</div>
	{/if}
{/if}

<style>
	.sm-disclosure-row-row {
		width: 100%;
		border: 0;
		background: transparent;
		text-align: left;
	}

	.sm-chat-reasoning-row-body {
		padding: 6px 0 6px 22px;
		color: var(--sm-alias-label-tertiary);
		font-size: 13px;
		line-height: 20px;
	}

	.thinking-plain {
		margin: 0;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}

	.sm-chat-assistant-markdown-streaming-status {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--sm-alias-label-tertiary);
		font-size: 13px;
		line-height: 20px;
	}
</style>
