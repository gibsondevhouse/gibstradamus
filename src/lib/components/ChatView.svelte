<script lang="ts">
import { tick, untrack } from 'svelte';
import { sendJson } from '#lib/chat/api';
import { appState, streamingSessions } from '#lib/chat/app-state.svelte';
import { coalesceEvents } from '#lib/chat/batch';
import { contextUsage } from '#lib/chat/context';
import { applyStreamEvent, settleStream } from '#lib/chat/reducer';
import ChatMessage from '#lib/components/ChatMessage.svelte';
import CompactionNotice from '#lib/components/CompactionNotice.svelte';
import Composer from '#lib/components/Composer.svelte';
import type {
	ChatMessage as ChatMessageType,
	ChatStreamEvent,
	Compaction,
	SessionDetail,
	SessionSummary,
	Settings
} from '#lib/types';
import { readChatStream } from '#lib/utils/stream';
import { toAnnouncement } from '#lib/utils/turn';
import { invalidate, replaceState } from '$app/navigation';
import { page } from '$app/state';

interface OllamaStatus {
	ok: boolean;
	numCtx: number;
	host: string;
	defaultModel: string;
	models: string[];
	error?: string;
}

interface Props {
	/** The saved session to open, or null for a new, empty one. */
	session: SessionDetail | null;
	status: OllamaStatus;
}

let { session, status }: Props = $props();

// svelte-ignore state_referenced_locally
let sessionId = $state<string | null>(session?.id ?? null);
// svelte-ignore state_referenced_locally
let messages = $state<ChatMessageType[]>(session?.messages ?? []);
let draft = $state('');
let isStreaming = $state(false);
// What this view has learned about Ollama since the page loaded (a health
// check, or a reply that worked or failed). Until then the load's status holds.
let health = $state<{ ok: boolean; error?: string } | null>(null);
const ollamaOk = $derived((health ?? status).ok);
const ollamaError = $derived((health ?? status).error);
let recheckingHealth = $state(false);

let bodyEl = $state<HTMLElement | undefined>();
let scrollEl = $state<HTMLElement | undefined>();
let composerSeatEl = $state<HTMLElement | undefined>();

let viewportWidth = $state(1024);
let viewportHeight = $state(720);
let composerHeight = $state(132);
let followTail = $state(true);

let activeController: AbortController | null = null;

// One polite live region speaks each finished reply once. The transcript
// itself is not live: announcing it token by token would be unusable.
let announcement = $state('');

let composer = $state<{ focus: () => void } | undefined>();
$effect(() => {
	// Opening a session puts the keyboard in the message box, where a mouse
	// user would click next; touch devices keep their keyboard closed.
	if (composer && window.matchMedia('(pointer: fine)').matches) {
		composer.focus();
	}
});
let idCounter = 0;

$effect(() => {
	appState.currentSessionId = sessionId;
});

/**
 * A session can still be replying from an earlier visit (the reply keeps
 * running on the server when you switch away). Show that, and reload the
 * saved session until the reply lands.
 */
// Only this view's own stream counts: an earlier view of the same session in
// this tab may still be reading the reply, but it is not on screen.
const replyingElsewhere = $derived(Boolean(session?.running) && !isStreaming);

// Take the saved copy only when the server sends a new one. Re-running this
// when a stream ends would put the stale copy back over the turn just shown.
// svelte-ignore state_referenced_locally
let adopted = session;
// svelte-ignore state_referenced_locally
let compaction = $state<Compaction | null>(session?.compaction ?? null);
let compacting = $state(false);
let compactError = $state<string | null>(null);
$effect(() => {
	const saved = session;
	if (saved && saved !== adopted && !untrack(() => isStreaming)) {
		adopted = saved;
		messages = saved.messages;
		compaction = saved.compaction;
	}
});

$effect(() => {
	if (!replyingElsewhere) return;
	const timer = setInterval(() => {
		void invalidate('app:session');
	}, 1500);
	return () => clearInterval(timer);
});

const summary = $derived<SessionSummary | undefined>(
	(page.data.sessions as SessionSummary[] | undefined)?.find(
		(item) => item.id === sessionId
	)
);
const context = $derived(contextUsage(messages, status.numCtx, compaction));
const whenFull = $derived(
	(page.data.settings as Settings | undefined)?.whenFull ?? 'ask'
);
/** Full, and the owner has to choose what happens next. */
const blockedFull = $derived(
	context.level === 'full' && !isStreaming && !replyingElsewhere
);

$effect(() => {
	// The settings panel's Context page shows the open session's usage.
	appState.context = context;
});
// The character, as the owner has set it up.
const characterName = $derived(
	(page.data.settings as Settings | undefined)?.name ?? 'gibstradamus'
);
const greeting = $derived(
	(page.data.settings as Settings | undefined)?.greeting ?? ''
);
const isHero = $derived(messages.length === 0 && !replyingElsewhere);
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
		if (bodyEl) viewportWidth = bodyEl.clientWidth;
		if (scrollEl) viewportHeight = scrollEl.clientHeight;
		if (composerSeatEl) composerHeight = composerSeatEl.offsetHeight;
	});

	observer.observe(bodyEl);
	observer.observe(scrollEl);
	if (composerSeatEl) observer.observe(composerSeatEl);

	return () => observer.disconnect();
});

$effect(() => {
	// Open a saved session at its latest turn.
	if (scrollEl && session) {
		scrollEl.scrollTop = scrollEl.scrollHeight;
	}
});

$effect(() => {
	// When the composer's seat grows (a notice appears above it), keep the
	// end of the transcript in view rather than under the seat.
	void composerHeight;
	void scrollToBottom();
});

function handleScroll() {
	if (!scrollEl) return;
	const distanceFromBottom =
		scrollEl.scrollHeight - scrollEl.scrollTop - scrollEl.clientHeight;
	followTail = distanceFromBottom < 48;
}

function backToBottom() {
	if (!scrollEl) return;
	followTail = true;
	const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
	scrollEl.scrollTo({
		top: scrollEl.scrollHeight,
		behavior: reduce ? 'auto' : 'smooth'
	});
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
		const next = (await res.json()) as OllamaStatus;
		health = { ok: next.ok, error: next.error };
	} catch {
		health = { ok: false, error: ollamaError };
	} finally {
		recheckingHealth = false;
	}
}

// Stop pressed before the server has taken the turn. Aborting then would
// leave a turn the server may or may not have saved, with no session to come
// back to; instead the request is aborted the moment the server answers.
let stopPending = false;
let turnAccepted = false;

async function handleStop() {
	if (activeController) {
		if (turnAccepted) {
			activeController.abort();
		} else {
			stopPending = true;
			// A server that never answers must still be stoppable.
			const controller = activeController;
			setTimeout(() => controller.abort(), 3000);
		}
		return;
	}
	// The reply was started by an earlier view; ask the server to end it.
	if (replyingElsewhere && sessionId) {
		try {
			await sendJson('POST', `/api/sessions/${sessionId}/stop`);
		} catch {
			// The reply finishes on its own; polling picks it up either way.
		}
		void invalidate('app:session');
	}
}

/** Asks the model to name a brand-new session; best effort, never blocks. */
async function requestTitle(id: string) {
	try {
		await sendJson('POST', `/api/sessions/${id}/title`);
	} catch {
		// The first-message title stays.
	}
	void invalidate('app:sessions');
}

/**
 * Failed turns the server never saved (it rejected the request before the
 * stream began). Retrying one resends the message; any other turn is
 * regenerated in place on the server.
 */
const unsavedTurns = new Set<string>();

async function handleSend() {
	const prompt = draft.trim();
	if (!prompt || isStreaming || replyingElsewhere || compacting) return;
	if (context.level === 'full') {
		// A full session is never sent as it is. Compact first when the owner
		// has chosen that; otherwise the notice above the composer asks.
		if (whenFull !== 'compact') return;
		if (!(await compact())) return;
	}
	draft = '';
	await runTurn({ prompt });
}

/**
 * Asks the model to summarize everything before the last two exchanges.
 * Returns whether it worked; a failure leaves the session as it was.
 */
async function compact(): Promise<boolean> {
	if (!sessionId || compacting) return false;
	compacting = true;
	compactError = null;
	announcement = 'Compacting this session.';
	try {
		const response = await sendJson(
			'POST',
			`/api/sessions/${sessionId}/compact`
		);
		const data = (await response.json().catch(() => ({}))) as {
			compaction?: Compaction;
			error?: string;
		};
		if (!response.ok || !data.compaction) {
			compactError = data.error ?? 'This session could not be compacted.';
			announcement = compactError;
			return false;
		}
		compaction = data.compaction;
		announcement = 'Session compacted.';
		return true;
	} catch {
		compactError = 'Could not reach the app server.';
		return false;
	} finally {
		compacting = false;
	}
}

/** Retry after a failure, or Regenerate the latest reply. */
async function handleRetry() {
	if (isStreaming || replyingElsewhere) return;
	const reply = messages.at(-1);
	const prompt = messages.at(-2);
	if (reply?.role !== 'assistant' || prompt?.role !== 'user') return;
	if (unsavedTurns.delete(reply.id)) {
		messages = messages.slice(0, -2);
		await runTurn({ prompt: prompt.content });
	} else {
		messages = messages.slice(0, -1);
		await runTurn({ regenerate: true });
	}
}

async function runTurn(turn: { prompt: string } | { regenerate: true }) {
	followTail = true;
	announcement = '';

	// Local ids until the server names the turn; then its ids are used, so
	// markers the server refers to (a compaction's cut) line up.
	let assistantId = nextId('assistant');
	let userLocalId: string | null = null;
	const assistantMessage: ChatMessageType = {
		id: assistantId,
		role: 'assistant',
		content: '',
		thinking: '',
		createdAt: Date.now(),
		status: 'streaming'
	};

	if ('prompt' in turn) {
		userLocalId = nextId('user');
		const userMessage: ChatMessageType = {
			id: userLocalId,
			role: 'user',
			content: turn.prompt,
			createdAt: Date.now(),
			status: 'done'
		};
		messages = [...messages, userMessage, assistantMessage];
	} else {
		messages = [...messages, assistantMessage];
	}
	isStreaming = true;
	await scrollToBottom();

	const controller = new AbortController();
	activeController = controller;
	let streamedId: string | null = sessionId;
	// The server has taken the turn and will save it, whatever happens next.
	let accepted = false;
	stopPending = false;
	turnAccepted = false;

	// Events waiting for the next frame, applied together by flush().
	let queued: ChatStreamEvent[] = [];
	let frame: number | undefined;
	const flush = () => {
		if (frame !== undefined) cancelAnimationFrame(frame);
		frame = undefined;
		if (queued.length === 0) return;
		const events = coalesceEvents(queued);
		queued = [];
		updateAssistantMessage(assistantId, (msg) =>
			events.reduce((next, event) => applyStreamEvent(next, event), msg)
		);
		if (events.some((e) => e.type === 'thinking' || e.type === 'content')) {
			health = { ok: true };
			void scrollToBottom();
		}
	};

	try {
		const response = await sendJson(
			'POST',
			'/api/chat',
			{
				...('prompt' in turn ? { message: turn.prompt } : { regenerate: true }),
				sessionId: sessionId ?? undefined
			},
			controller.signal
		);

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
			unsavedTurns.add(assistantId);
			return;
		}

		for await (const event of readChatStream(response.body)) {
			if (event.type === 'session') {
				accepted = true;
				streamedId = event.session.id;
				streamingSessions.add(streamedId);
				if (!sessionId) {
					// The first message created the session: give it its own URL
					// without a navigation, so this view and its stream stay put.
					sessionId = streamedId;
					replaceState(`/s/${streamedId}`, {});
				}
				const localAssistant = assistantId;
				messages = messages.map((msg) =>
					msg.id === localAssistant
						? { ...msg, id: event.assistantMessageId }
						: msg.id === userLocalId
							? { ...msg, id: event.userMessageId }
							: msg
				);
				assistantId = event.assistantMessageId;
				void invalidate('app:sessions');
				turnAccepted = true;
				if (stopPending) controller.abort();
				continue;
			}
			if (event.type === 'error') {
				if (/not reachable/i.test(event.error)) {
					health = { ok: false, error: event.error };
				}
			}
			queued.push(event);
			if (event.type === 'thinking' || event.type === 'content') {
				// Tokens can arrive faster than the screen redraws: apply a
				// frame's worth at once.
				frame ??= requestAnimationFrame(flush);
			} else {
				flush();
			}
		}
		flush();

		// Guard against an abrupt EOF without an explicit done event.
		updateAssistantMessage(assistantId, (msg) => settleStream(msg));
	} catch (error) {
		flush();
		if (controller.signal.aborted) {
			updateAssistantMessage(assistantId, (msg) => ({
				...msg,
				status: 'stopped',
				createdAt: Date.now()
			}));
		} else {
			const message =
				error instanceof Error ? error.message : 'Unable to reach server.';
			if (!accepted) unsavedTurns.add(assistantId);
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
		const finished = messages.find((msg) => msg.id === assistantId);
		if (finished?.status === 'done' && finished.content) {
			announcement = `${characterName} replied: ${toAnnouncement(finished.content)}`;
		} else if (finished?.status === 'stopped') {
			announcement = 'Reply stopped.';
		}
		if (streamedId) {
			streamingSessions.delete(streamedId);
			// Refresh the list now so the row stops showing as replying; the
			// title request refreshes it again when the name arrives.
			void invalidate('app:sessions');
			// Name the session after its first exchange; the server ignores
			// the request once a title exists.
			if (messages.length <= 2) void requestTitle(streamedId);
		}
		await scrollToBottom();
	}
}

function updateAssistantMessage(
	id: string,
	updater: (current: ChatMessageType) => ChatMessageType
) {
	// Replace the one message in place; the rest of the list is untouched.
	const index = messages.findLastIndex((msg) => msg.id === id);
	if (index !== -1) messages[index] = updater(messages[index]);
}

const pendingReply: ChatMessageType = {
	id: 'replying-elsewhere',
	role: 'assistant',
	content: '',
	thinking: '',
	createdAt: Date.now(),
	status: 'streaming'
};
</script>

<main id="main" class="sm-conversation-root" data-phase={isHero ? 'hero' : 'active'}>
	<header
		class="sm-conversation-root-header"
		class:sm-conversation-root-header-blank={isHero}
	>
		<div class="sm-conversation-root-title-row">
			<div class="sm-conversation-root-title-cluster">
				{#if !isHero}
					<nav class="sm-conversation-root-crumbs" aria-label="Session">
						<span class="sm-conversation-root-crumb-seg">
							<h1 class="sm-conversation-root-crumb sm-conversation-root-crumb-current session-title">
								{summary?.title ?? session?.title ?? 'New session'}
							</h1>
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
										<span>{characterName}</span>
										<span class="sm-conversation-hero-shell-preview-badge">Local</span>
									</span>
								</div>
								{#if greeting && (ollamaOk || !ollamaError)}
									<p class="greeting">{greeting}</p>
								{/if}
								{#if !ollamaOk && ollamaError}
									<div class="sm-conversation-hero-shell-body">
										<div class="sm-conversation-input-bar-notice" role="status">
											Ollama is not reachable at {status.host}: {ollamaError}
										</div>
									</div>
								{/if}
							</div>
						</div>

						<Composer
							name={characterName}
							bind:this={composer}
							bind:value={draft}
							isHero={true}
							{isStreaming}
							{context}
							{ollamaOk}
							onSend={handleSend}
							onStop={handleStop}
						/>
					</div>
				</div>
			{:else}
				<div class="sm-conversation-root-view-area">
					<div class="sm-chat-view-frame">
						<div class="sm-chat-view">
							<div class="sm-chat-view-scroll">
								<div
									class="sm-chat-view-column"
									data-chat-flow=""
									role="region"
									aria-label="Conversation"
									aria-busy={isStreaming || replyingElsewhere}
								>
									{#each messages as message, index (message.id)}
										{@const isLast = index === messages.length - 1 && !replyingElsewhere}
										<ChatMessage
											{message}
											isLatest={isLast}
											onRetry={isLast && message.role === 'assistant' && !isStreaming
												? handleRetry
												: undefined}
										/>
										{#if compaction && message.id === compaction.afterMessageId}
											<CompactionNotice {compaction} />
										{/if}
									{/each}
									{#if replyingElsewhere}
										<ChatMessage message={pendingReply} isLatest={true} />
									{/if}
								</div>
							</div>
						</div>
					<!-- After the transcript in flow, so its sticky offset holds it above the composer. -->
						{#if !followTail}
							<div class="sm-chat-view-to-bottom-slot">
								<button
									type="button"
									class="sm-chat-view-to-bottom"
									aria-label="Back to bottom"
									onclick={backToBottom}
								>
									<svg class="sm-icon" width="16" height="16" aria-hidden="true">
										<use href="#sm-icon-chevron-down-outline-regular" />
									</svg>
								</button>
							</div>
						{/if}
					</div>
				</div>

				<div
					bind:this={composerSeatEl}
					class="sm-conversation-root-composer-seat"
					data-composer-seat=""
					data-conversation-region="composer"
				>
					<div class="sm-conversation-root-composer-stack">
						{#if compacting}
							<div class="sm-conversation-input-bar-notice full-notice" role="status">
								<span>Compacting this session. This can take a while on a long one.</span>
							</div>
						{:else if blockedFull && whenFull === 'ask'}
							<div class="sm-conversation-input-bar-notice full-notice" role="status">
								<span>
									{compactError ??
										'This session has filled its context window. Sending more would make the model forget the start.'}
								</span>
								<span class="full-actions">
									<button
										type="button"
										class="sm-button sm-button-outline sm-button-sm"
										onclick={() => void compact()}
									>
										Compact and continue
									</button>
									<a class="sm-button sm-button-ghost sm-button-sm" href="/">New session</a>
								</span>
							</div>
						{:else if compactError}
							<div class="sm-conversation-input-bar-notice full-notice" role="alert">
								<span>{compactError}</span>
							</div>
						{/if}
						<Composer
							blocked={compacting || (blockedFull && whenFull === 'ask')}
							name={characterName}
							bind:this={composer}
							bind:value={draft}
							isHero={false}
							isStreaming={isStreaming || replyingElsewhere}
							{context}
							{ollamaOk}
							onSend={handleSend}
							onStop={handleStop}
						/>
					</div>
				</div>
			{/if}
		</div>
	</div>
	<div class="sm-chat-accessibility-visually-hidden" role="status" aria-live="polite">
		{announcement}
	</div>
</main>

<style>
	/* The crumb is the page's heading; keep the crumb's own type, not h1's. */
	/* The character's greeting: one quiet line under its name. */
	.greeting {
		margin: 0;
		max-width: 48ch;
		color: var(--sm-alias-label-secondary);
		font-size: var(--sm-content-font-size, 14px);
		line-height: calc(22px + var(--sm-content-font-delta, 0px));
		text-align: center;
		text-wrap: balance;
	}

	/* The full-session notice: the system's composer notice with its actions. */
	.full-notice {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 6px 12px;
		padding: 6px 8px 6px 12px;
		/* Centred on the composer's axis, like the card under it. */
		margin-inline: auto;
		/* Solid, because the transcript scrolls underneath it. */
		background: var(--sm-alias-bg-layer-2);
		box-shadow: inset 0 0 0 0.5px var(--sm-alias-border-l2);
	}

	.full-actions a {
		text-decoration: none;
	}

	.full-actions {
		display: inline-flex;
		gap: 4px;
	}

	.session-title {
		margin: 0;
		font: inherit;
		/* The crumb caps a trail's segments at 220px; a lone title may use the row. */
		max-width: min(64ch, 100%);
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
