<script lang="ts">
import { tick } from 'svelte';
import { buildPayload } from '#lib/chat/payload';
import { applyStreamEvent, settleStream } from '#lib/chat/reducer';
import ChatMessage from '#lib/components/ChatMessage.svelte';
import Composer from '#lib/components/Composer.svelte';
import type { ChatMessage as ChatMessageType } from '#lib/types';
import { readChatStream } from '#lib/utils/stream';
import type { PageData } from './$types';

let { data }: { data: PageData } = $props();

let messages = $state<ChatMessageType[]>([]);
let draft = $state('');
let isStreaming = $state(false);
let selectedModel = $state('');
let models = $state<string[]>([]);
let ollamaOk = $state(false);
let ollamaError = $state<string | undefined>(undefined);
let recheckingHealth = $state(false);

let bodyEl = $state<HTMLElement | undefined>();
let scrollEl = $state<HTMLElement | undefined>();
let composerSeatEl = $state<HTMLElement | undefined>();

let viewportWidth = $state(1024);
let viewportHeight = $state(720);
let composerHeight = $state(132);
let followTail = $state(true);

let activeController: AbortController | null = null;
let idCounter = 0;

$effect(() => {
	const status = data.status;
	ollamaOk = status.ok;
	ollamaError = status.error;
	models = status.models;
	if (!selectedModel) {
		selectedModel = status.models.includes(status.defaultModel)
			? status.defaultModel
			: (status.models[0] ?? status.defaultModel);
	}
});

const isHero = $derived(messages.length === 0);
const narrowWidthStyle = $derived(
	viewportWidth > 0 && viewportWidth < 744
		? `${Math.max(260, viewportWidth - 64)}px`
		: undefined
);

function nextId(prefix: string): string {
	idCounter += 1;
	return `${prefix}-${Date.now()}-${idCounter}`;
}

$effect(() => {
	if (!bodyEl || !scrollEl) return;

	const observer = new ResizeObserver(() => {
		if (bodyEl) {
			viewportWidth = bodyEl.clientWidth;
		}
		if (scrollEl) {
			viewportHeight = scrollEl.clientHeight;
		}
		if (composerSeatEl) {
			composerHeight = composerSeatEl.offsetHeight;
		}
	});

	observer.observe(bodyEl);
	observer.observe(scrollEl);
	if (composerSeatEl) {
		observer.observe(composerSeatEl);
	}

	return () => observer.disconnect();
});

function handleScroll() {
	if (!scrollEl) return;
	const distanceFromBottom =
		scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight;
	followTail = distanceFromBottom < 48;
}

async function scrollToBottom() {
	if (!scrollEl || !followTail) return;
	await tick();
	scrollEl.scrollTop = scrollEl.scrollHeight;
}

async function refreshHealth() {
	if (recheckingHealth) return;
	recheckingHealth = true;
	try {
		const res = await fetch('/api/health');
		const status = (await res.json()) as PageData['status'];
		ollamaOk = status.ok;
		ollamaError = status.error;
		models = status.models;
		if (
			!selectedModel ||
			(status.models.length > 0 && !status.models.includes(selectedModel))
		) {
			selectedModel = status.models.includes(status.defaultModel)
				? status.defaultModel
				: (status.models[0] ?? status.defaultModel);
		}
	} catch {
		ollamaOk = false;
	} finally {
		recheckingHealth = false;
	}
}

function handleNewChat() {
	if (activeController) {
		activeController.abort();
		activeController = null;
	}
	isStreaming = false;
	messages = [];
	followTail = true;
}

function handleStop() {
	if (activeController) {
		activeController.abort();
	}
}

async function handleSend() {
	const prompt = draft.trim();
	if (!prompt || isStreaming) return;

	draft = '';
	followTail = true;

	const userMessage: ChatMessageType = {
		id: nextId('user'),
		role: 'user',
		content: prompt,
		createdAt: Date.now(),
		status: 'done'
	};

	const assistantId = nextId('assistant');
	const assistantMessage: ChatMessageType = {
		id: assistantId,
		role: 'assistant',
		content: '',
		thinking: '',
		createdAt: Date.now(),
		status: 'streaming'
	};

	const payloadMessages = buildPayload([...messages, userMessage]);

	messages = [...messages, userMessage, assistantMessage];
	isStreaming = true;
	await scrollToBottom();

	const controller = new AbortController();
	activeController = controller;

	try {
		const response = await fetch('/api/chat', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				model: selectedModel,
				messages: payloadMessages
			}),
			signal: controller.signal
		});

		if (!response.ok || !response.body) {
			let errorMessage = `Request failed (${response.status})`;
			try {
				const data = (await response.json()) as { error?: string };
				if (data.error) errorMessage = data.error;
			} catch {
				// Keep status fallback.
			}
			updateAssistantMessage(assistantId, (msg) => ({
				...msg,
				status: 'error',
				error: errorMessage
			}));
			ollamaOk = false;
			return;
		}

		ollamaOk = true;
		ollamaError = undefined;

		for await (const event of readChatStream(response.body)) {
			updateAssistantMessage(assistantId, (msg) =>
				applyStreamEvent(msg, event)
			);
			if (event.type === 'thinking' || event.type === 'content') {
				void scrollToBottom();
			}
		}

		// Guard against an abrupt EOF without an explicit done event.
		updateAssistantMessage(assistantId, (msg) => settleStream(msg));
	} catch (error) {
		if (controller.signal.aborted) {
			updateAssistantMessage(assistantId, (msg) => ({
				...msg,
				status: 'stopped',
				createdAt: Date.now()
			}));
		} else {
			const message =
				error instanceof Error ? error.message : 'Unable to reach server.';
			updateAssistantMessage(assistantId, (msg) => ({
				...msg,
				status: 'error',
				error: message
			}));
		}
	} finally {
		if (activeController === controller) {
			activeController = null;
		}
		isStreaming = false;
		await scrollToBottom();
	}
}

function updateAssistantMessage(
	id: string,
	updater: (current: ChatMessageType) => ChatMessageType
) {
	messages = messages.map((msg) => (msg.id === id ? updater(msg) : msg));
}
</script>

<main class="sm-conversation-root" data-phase={isHero ? 'hero' : 'active'}>
	<header
		class="sm-conversation-root-header"
		class:sm-conversation-root-header-blank={isHero}
	>
		<div class="sm-conversation-root-title-row">
			<div class="sm-conversation-root-title-cluster">
				{#if !isHero}
					<nav class="sm-conversation-root-crumbs" aria-label="Chat">
						<span class="sm-conversation-root-crumb-seg">
							<span class="sm-conversation-root-crumb sm-conversation-root-crumb-current">
								gibstradamus
							</span>
						</span>
					</nav>
				{/if}
			</div>

			<div class="sm-conversation-root-header-utilities">
				{#if !ollamaOk}
					<button
						type="button"
						class="sm-button sm-button-ghost sm-button-sm"
						disabled={recheckingHealth}
						onclick={refreshHealth}
					>
						<svg class="sm-icon" width="14" height="14" aria-hidden="true">
							<use href="#sm-icon-refresh-outline-regular" />
						</svg>
						<span>{recheckingHealth ? 'Checking…' : 'Reconnect Ollama'}</span>
					</button>
				{/if}
				{#if !isHero}
					<button
						type="button"
						class="sm-button sm-button-ghost sm-button-sm"
						onclick={handleNewChat}
					>
						<svg class="sm-icon" width="14" height="14" aria-hidden="true">
							<use href="#sm-icon-new-chat-outline-regular" />
						</svg>
						<span>New chat</span>
					</button>
				{/if}
			</div>
		</div>
	</header>

	<div
		bind:this={bodyEl}
		class="sm-conversation-root-body"
		data-conversation-content=""
		data-conversation-region="chat"
		data-content-phase={isHero ? 'hero' : 'active'}
		style:--sm-conversation-column-width={`${viewportWidth}px`}
		style:--sm-conversation-viewport-width={`${viewportWidth}px`}
		style:--sm-chat-user-width={narrowWidthStyle}
	>
		<div
			bind:this={scrollEl}
			class="sm-conversation-root-scroll-body"
			data-conversation-scroll=""
			style:--sm-composer-height={`${composerHeight}px`}
			style:--sm-conversation-viewport-height={`${viewportHeight}px`}
			onscroll={handleScroll}
		>
			{#if isHero}
				<div
					bind:this={composerSeatEl}
					class="sm-conversation-root-composer-seat"
					data-composer-seat=""
					data-conversation-region="composer"
				>
					<div class="sm-conversation-root-composer-stack sm-conversation-root-composer-hero">
						<div class="sm-conversation-hero-shell">
							<div class="sm-conversation-hero-shell-stack">
								<div class="sm-conversation-hero-shell-headline">
									<span class="sm-conversation-hero-shell-mark-hitbox">
										<svg
											class="sm-icon sm-conversation-hero-shell-mark"
											width="34"
											height="34"
											aria-hidden="true"
										>
											<use href="#sm-icon-sparkle-medium" />
										</svg>
									</span>
									<span class="sm-conversation-hero-shell-title-group">
										<span>gibstradamus</span>
										<span class="sm-conversation-hero-shell-preview-badge">Local</span>
									</span>
								</div>
								{#if !ollamaOk && ollamaError}
									<div class="sm-conversation-hero-shell-body">
										<div class="sm-conversation-input-bar-notice" role="status">
											Ollama is not reachable at {data.status.host}: {ollamaError}
										</div>
									</div>
								{/if}
							</div>
						</div>

						<Composer
							bind:value={draft}
							isHero={true}
							{isStreaming}
							{selectedModel}
							{models}
							{ollamaOk}
							onSend={handleSend}
							onStop={handleStop}
							onModelChange={(model: string) => (selectedModel = model)}
						/>
					</div>
				</div>
			{:else}
				<div class="sm-conversation-root-view-area">
					<div class="sm-chat-view-frame">
						<div class="sm-chat-view">
							<div class="sm-chat-view-scroll">
								<div class="sm-chat-view-column" data-chat-flow="">
									{#each messages as message, index (message.id)}
										<ChatMessage
											{message}
											isLatest={index === messages.length - 1}
										/>
									{/each}
								</div>
							</div>
						</div>
					</div>
				</div>

				<div
					bind:this={composerSeatEl}
					class="sm-conversation-root-composer-seat"
					data-composer-seat=""
					data-conversation-region="composer"
				>
					<div class="sm-conversation-root-composer-stack">
						<Composer
							bind:value={draft}
							isHero={false}
							{isStreaming}
							{selectedModel}
							{models}
							{ollamaOk}
							onSend={handleSend}
							onStop={handleStop}
							onModelChange={(model: string) => (selectedModel = model)}
						/>
					</div>
				</div>
			{/if}
		</div>
	</div>
</main>
