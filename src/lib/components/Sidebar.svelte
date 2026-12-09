<script lang="ts">
import { tick } from 'svelte';
import { sendJson } from '#lib/chat/api';
import { appState, streamingSessions } from '#lib/chat/app-state.svelte';
import type { SearchResult, SessionSummary } from '#lib/types';
import { splitSnippet } from '#lib/utils/snippet';
import { formatRelativeShort, groupByDate } from '#lib/utils/time';
import { goto, invalidate } from '$app/navigation';

interface Props {
	sessions: SessionSummary[];
	/** Folded to the 56px rail. */
	rail: boolean;
	/** Shown as a drawer over the chat (narrow windows). */
	drawer: boolean;
	onToggle: () => void;
	/** Expand from the rail, then open search. */
	onExpand: () => void;
	/** Called after any navigation, so a drawer can close. */
	onNavigate: () => void;
	onSettings: () => void;
	settingsOpen: boolean;
}

let {
	sessions,
	rail,
	drawer,
	onToggle,
	onExpand,
	onNavigate,
	onSettings,
	settingsOpen
}: Props = $props();

// A clock for the relative times; a minute is the finest step they show.
let now = $state(Date.now());
$effect(() => {
	const timer = setInterval(() => {
		now = Date.now();
	}, 60_000);
	return () => clearInterval(timer);
});

const groups = $derived(groupByDate(sessions, now));

// ---- Search --------------------------------------------------------------

let searchOpen = $state(false);
let query = $state('');
let results = $state<SearchResult[]>([]);
let searching = $state(false);
let activeIndex = $state(0);
let searchInput = $state<HTMLInputElement | undefined>();
let searchController: AbortController | null = null;
let searchTimer: ReturnType<typeof setTimeout> | undefined;

const hasQuery = $derived(query.trim().length > 0);

async function openSearch() {
	searchOpen = true;
	await tick();
	searchInput?.focus();
	searchInput?.select();
}

function closeSearch() {
	searchOpen = false;
	query = '';
	results = [];
	searching = false;
	searchController?.abort();
	clearTimeout(searchTimer);
}

// The layout asks for search from the keyboard shortcut and the rail.
let lastSearchRequest = appState.searchRequest;
$effect(() => {
	const request = appState.searchRequest;
	if (request !== lastSearchRequest && !rail) {
		lastSearchRequest = request;
		void openSearch();
	}
});

function runSearch(text: string) {
	clearTimeout(searchTimer);
	searchController?.abort();
	activeIndex = 0;
	if (!text.trim()) {
		results = [];
		searching = false;
		return;
	}
	searching = true;
	searchTimer = setTimeout(async () => {
		const controller = new AbortController();
		searchController = controller;
		try {
			const response = await fetch(
				`/api/sessions?q=${encodeURIComponent(text)}`,
				{ signal: controller.signal }
			);
			const data = (await response.json()) as { results?: SearchResult[] };
			results = data.results ?? [];
		} catch {
			if (!controller.signal.aborted) results = [];
		} finally {
			if (searchController === controller) searching = false;
		}
	}, 120);
}

async function openResult(id: string) {
	closeSearch();
	await goto(`/s/${id}`);
	onNavigate();
}

function handleSearchKeydown(event: KeyboardEvent) {
	if (event.key === 'Escape') {
		event.preventDefault();
		closeSearch();
		return;
	}
	if (results.length === 0) return;
	if (event.key === 'ArrowDown') {
		event.preventDefault();
		activeIndex = (activeIndex + 1) % results.length;
	} else if (event.key === 'ArrowUp') {
		event.preventDefault();
		activeIndex = (activeIndex - 1 + results.length) % results.length;
	} else if (event.key === 'Enter' && !event.isComposing) {
		event.preventDefault();
		const pick = results[activeIndex];
		if (pick) void openResult(pick.id);
	}
}

// ---- New session -----------------------------------------------------------

async function newSession() {
	closeSearch();
	await goto('/');
	onNavigate();
}

// ---- Row menu ------------------------------------------------------------

let menuEl = $state<HTMLDivElement | undefined>();
let menuFor = $state<SessionSummary | null>(null);
let menuTrigger: HTMLButtonElement | null = null;

async function toggleMenu(session: SessionSummary, trigger: HTMLButtonElement) {
	if (menuFor?.id === session.id) {
		menuEl?.hidePopover();
		return;
	}
	menuFor = session;
	menuTrigger = trigger;
	await tick();
	menuEl?.showPopover();
	menuEl?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus();
}

function handleMenuToggle(event: ToggleEvent) {
	if (event.newState === 'closed') {
		menuFor = null;
	}
}

function handleMenuKeydown(event: KeyboardEvent) {
	const items = [
		...(menuEl?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
	];
	const index = items.indexOf(document.activeElement as HTMLButtonElement);
	if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
		event.preventDefault();
		const step = event.key === 'ArrowDown' ? 1 : -1;
		items[(index + step + items.length) % items.length]?.focus();
	} else if (event.key === 'Escape') {
		menuTrigger?.focus();
	}
}

function closeMenu() {
	menuEl?.hidePopover();
}

// ---- Rename --------------------------------------------------------------

let renamingId = $state<string | null>(null);
let renameValue = $state('');
let renameError = $state<string | null>(null);
let renameSaving = false;

function startRename() {
	const target = menuFor;
	closeMenu();
	if (!target) return;
	renamingId = target.id;
	renameValue = target.title;
	renameError = null;
}

function focusSelect(node: HTMLInputElement) {
	node.focus();
	node.select();
}

async function commitRename() {
	if (!renamingId || renameSaving) return;
	const id = renamingId;
	const title = renameValue.trim();
	const original = sessions.find((s) => s.id === id)?.title;
	if (!title || title === original) {
		renamingId = null;
		return;
	}
	renameSaving = true;
	try {
		const response = await sendJson('PATCH', `/api/sessions/${id}`, { title });
		if (!response.ok) {
			const data = (await response.json().catch(() => ({}))) as {
				error?: string;
			};
			renameError = data.error ?? 'Could not rename this session.';
			return;
		}
		renamingId = null;
		renameError = null;
		await invalidate('app:sessions');
	} catch {
		renameError = 'Could not reach the app server.';
	} finally {
		renameSaving = false;
	}
}

function handleRenameKeydown(event: KeyboardEvent) {
	if (event.key === 'Enter' && !event.isComposing) {
		event.preventDefault();
		void commitRename();
	} else if (event.key === 'Escape') {
		event.preventDefault();
		renamingId = null;
		renameError = null;
	}
}

// ---- Delete --------------------------------------------------------------

let deleteDialog = $state<HTMLDialogElement | undefined>();
let deleteCancel = $state<HTMLButtonElement | undefined>();
let deleteTarget = $state<SessionSummary | null>(null);
let deleting = $state(false);
let deleteError = $state<string | null>(null);

function askDelete() {
	const target = menuFor;
	closeMenu();
	if (!target) return;
	deleteTarget = target;
	deleteError = null;
	deleteDialog?.showModal();
	// The safe choice gets focus, not the first control in the dialog.
	deleteCancel?.focus();
}

function closeDelete() {
	if (deleting) return;
	deleteDialog?.close();
}

async function confirmDelete() {
	if (!deleteTarget || deleting) return;
	const id = deleteTarget.id;
	deleting = true;
	deleteError = null;
	try {
		const response = await sendJson('DELETE', `/api/sessions/${id}`);
		if (!response.ok && response.status !== 404) {
			deleteError = 'Could not delete this session. Try again.';
			return;
		}
		deleteDialog?.close();
		if (appState.currentSessionId === id) {
			await goto('/');
		}
		await invalidate('app:sessions');
	} catch {
		deleteError = 'Could not reach the app server.';
	} finally {
		deleting = false;
	}
}

function isRunning(session: SessionSummary): boolean {
	return session.running || streamingSessions.has(session.id);
}
</script>

<div
	class="sm-sidebar-root sm-sidebar-root-quiet-bars"
	class:sm-sidebar-root-collapsed={rail}
	role={drawer ? 'dialog' : undefined}
	aria-modal={drawer ? 'true' : undefined}
	aria-label={drawer ? 'Navigation' : undefined}
>
	<div class="sm-sidebar-root-logo-row">
		{#if !rail}
			<a
				href="/"
				class="sm-sidebar-root-brand sm-sidebar-root-wide brand-link"
				aria-label="gibstradamus, new session"
				onclick={() => onNavigate()}
			>
				<span class="sm-sidebar-root-brand-identity" aria-hidden="true">
					<span class="sm-sidebar-root-brand-mark">
						<svg class="sm-icon" width="24" height="24" aria-hidden="true">
							<use href="#sm-icon-sparkle-regular" />
						</svg>
					</span>
					<span class="sm-sidebar-root-brand-name">gibstradamus</span>
				</span>
			</a>
		{/if}
		<button
			data-sidebar-toggle=""
			type="button"
			class="sm-sidebar-root-icon-button sm-sidebar-root-toggle"
			aria-label={rail ? 'Open sidebar' : 'Collapse sidebar'}
			aria-keyshortcuts="Meta+B Control+B"
			onclick={onToggle}
		>
			{#if rail}
				<span class="sm-sidebar-root-rail-mark" aria-hidden="true">
					<svg class="sm-icon" width="24" height="24" aria-hidden="true">
						<use href="#sm-icon-sparkle-regular" />
					</svg>
				</span>
			{/if}
			<svg
				class="sm-icon sm-sidebar-root-panel-icon"
				width={rail ? 18 : 16}
				height={rail ? 18 : 16}
				aria-hidden="true"
			>
				<use href="#sm-icon-panel-left-outline-regular" />
			</svg>
		</button>
	</div>

	<div class="sm-sidebar-root-scroll-region">
		<div class="sm-sidebar-root-scroll-area" data-sidebar-scrollport="">
			<div class="sm-sidebar-root-region-area">
				{#if rail}
					<div class="sm-workspace-browser sm-workspace-browser-rail">
						<div class="sm-workspace-browser-section-header">
							<div class="sm-workspace-browser-header-actions">
								<button
									type="button"
									class="sm-workspace-browser-icon-button"
									aria-label="New session"
									onclick={newSession}
								>
									<svg class="sm-icon" width="18" height="18" aria-hidden="true">
										<use href="#sm-icon-new-chat-outline-regular" />
									</svg>
								</button>
							</div>
						</div>
						<div class="sm-workspace-browser-search">
							<button
								type="button"
								class="sm-workspace-browser-search-button"
								aria-label="Search sessions"
								aria-keyshortcuts="Meta+K Control+K"
								onclick={onExpand}
							>
								<svg class="sm-icon" width="18" height="18" aria-hidden="true">
									<use href="#sm-icon-search-outline-regular" />
								</svg>
							</button>
						</div>
						<div class="sm-workspace-browser-list-area"></div>
					</div>
				{:else}
					<div class="sm-workspace-browser">
						<div class="sm-workspace-browser-section-header">
							<h2
								id="sessions-heading"
								class="sm-workspace-browser-section-label sm-workspace-browser-wide section-heading"
								class:sm-workspace-browser-section-label-hidden={searchOpen}
							>
								Sessions
							</h2>
							<div
								class="sm-workspace-browser-search-slot"
								class:sm-workspace-browser-search-slot-expanded={searchOpen}
							>
								<div
									class="sm-workspace-browser-search"
									class:sm-workspace-browser-search-expanded={searchOpen}
								>
									<button
										type="button"
										class="sm-workspace-browser-search-button"
										aria-label="Search sessions"
										aria-keyshortcuts="Meta+K Control+K"
										aria-expanded={searchOpen}
										onclick={() => (searchOpen ? searchInput?.focus() : openSearch())}
									>
										<svg
											class="sm-icon"
											width={searchOpen ? 11 : 14}
											height={searchOpen ? 11 : 14}
											aria-hidden="true"
										>
											<use href="#sm-icon-search-outline-regular" />
										</svg>
									</button>
									<input
										bind:this={searchInput}
										bind:value={query}
										class="sm-workspace-browser-search-input"
										type="text"
										placeholder="Search sessions"
										maxlength="500"
										tabindex={searchOpen ? 0 : -1}
										role="combobox"
										aria-label="Search sessions by title or message"
										aria-autocomplete="list"
										aria-controls="session-search-results"
										aria-expanded={searchOpen && hasQuery}
										aria-activedescendant={hasQuery && results[activeIndex]
											? `session-result-${activeIndex}`
											: undefined}
										oninput={() => runSearch(query)}
										onkeydown={handleSearchKeydown}
									/>
									{#if searchOpen}
										<button
											type="button"
											class="sm-workspace-browser-clear-button"
											aria-label={hasQuery ? 'Clear search' : 'Close search'}
											onclick={closeSearch}
										>
											<svg class="sm-icon" width="14" height="14" aria-hidden="true">
												<use href="#sm-icon-close-fill-regular" />
											</svg>
										</button>
									{/if}
								</div>
							</div>
							<div
								class="sm-workspace-browser-header-actions"
								class:sm-workspace-browser-header-actions-hidden={searchOpen}
							>
								<button
									type="button"
									class="sm-workspace-browser-icon-button"
									aria-label="New session"
									tabindex={searchOpen ? -1 : 0}
									onclick={newSession}
								>
									<svg class="sm-icon" width="16" height="16" aria-hidden="true">
										<use href="#sm-icon-new-chat-outline-regular" />
									</svg>
								</button>
							</div>
						</div>

						<div class="sm-workspace-browser-list-area">
							<div class="sm-workspace-browser-tree-body sm-workspace-browser-wide">
								<div class="sm-workspace-browser-list">
									{#if searchOpen && hasQuery}
										<div
											id="session-search-results"
											class="sm-workspace-browser-search-tree"
											role="listbox"
											aria-label="Search results"
										>
											{#each results as result, index (result.id)}
												<a
													id={`session-result-${index}`}
													href={`/s/${result.id}`}
													class="sm-workspace-rows-search-result-row result-link"
													class:sm-workspace-rows-selected={index === activeIndex}
													role="option"
													aria-selected={index === activeIndex}
													tabindex="-1"
													onclick={(event) => {
														event.preventDefault();
														void openResult(result.id);
													}}
												>
													<span class="sm-workspace-rows-search-result-heading">
														<span class="sm-workspace-rows-search-result-title">
															{result.title}
														</span>
													</span>
													<span class="sm-workspace-rows-search-result-meta">
														{#if result.snippet}
															<span class="sm-workspace-rows-search-result-snippet">
																{#each splitSnippet(result.snippet) as part, partIndex (partIndex)}
																	{#if part.match}<mark class="match">{part.text}</mark
																		>{:else}{part.text}{/if}
																{/each}
															</span>
														{:else}
															<span class="sm-workspace-rows-search-result-workspace">
																{formatRelativeShort(result.updatedAt, now)}
															</span>
														{/if}
													</span>
												</a>
											{/each}
										</div>
										{#if searching && results.length === 0}
											<div aria-hidden="true">
												{#each [0, 1] as skeleton (skeleton)}
													<div class="sm-workspace-browser-skeleton-row">
														<span class="sm-workspace-browser-skeleton-dot"></span>
														<span class="sm-workspace-browser-skeleton-bars">
															<span class="sm-workspace-browser-skeleton-bar"></span>
															<span
																class="sm-workspace-browser-skeleton-bar sm-workspace-browser-skeleton-bar-wide"
															></span>
														</span>
													</div>
												{/each}
											</div>
										{/if}
										<div class="sm-workspace-browser-search-status" role="status">
											{#if !searching && results.length === 0}
												No sessions match “{query.trim()}”
											{:else if !searching}
												<span class="sm-workspace-rows-visually-hidden">
													{results.length}
													{results.length === 1 ? 'session matches' : 'sessions match'}
												</span>
											{/if}
										</div>
									{:else if sessions.length === 0}
										<div class="sm-workspace-browser-empty-state">
											<svg class="sm-icon" width="24" height="24" aria-hidden="true">
												<use href="#sm-icon-queue-outline-regular" />
											</svg>
											<div>No sessions yet</div>
										</div>
									{:else}
										<nav aria-labelledby="sessions-heading">
											{#each groups as group (group.label)}
												<section class="sm-workspace-browser-group-section" aria-label={group.label}>
													<h3 class="group-label">{group.label}</h3>
													<ul class="session-list">
														{#each group.items as session (session.id)}
															{@const selected = session.id === appState.currentSessionId}
															{@const running = isRunning(session)}
															<li>
																<div
																	class="sm-workspace-rows-session-row"
																	class:sm-workspace-rows-selected={selected}
																	class:sm-workspace-rows-menu-open={menuFor?.id === session.id}
																>
																	{#if renamingId === session.id}
																		<input
																			class="sm-workspace-rows-rename-input rename-field"
																			bind:value={renameValue}
																			maxlength="200"
																			aria-label="Session name"
																			aria-invalid={renameError ? 'true' : undefined}
																			aria-describedby={renameError ? 'rename-error' : undefined}
																			use:focusSelect
																			onkeydown={handleRenameKeydown}
																			onblur={() => void commitRename()}
																		/>
																	{:else}
																		<a
																			class="session-link"
																			href={`/s/${session.id}`}
																			aria-current={selected ? 'page' : undefined}
																			onclick={() => onNavigate()}
																		>
																			<span class="sm-workspace-rows-title">{session.title}</span>
																			<span class="sm-workspace-rows-row-resting">
																				{#if running}
																					<svg
																						class="sm-state-dot-spinner"
																						data-state="ongoing"
																						width="14"
																						height="14"
																						viewBox="0 0 24 24"
																						aria-hidden="true"
																					>
																						<g class="sm-state-dot-spinner-motion">
																							<circle
																								class="sm-state-dot-spinner-track"
																								cx="12"
																								cy="12"
																								r="9.5"
																							/>
																							<circle
																								class="sm-state-dot-spinner-arc"
																								cx="12"
																								cy="12"
																								r="9.5"
																							/>
																						</g>
																					</svg>
																					<span class="sm-workspace-rows-visually-hidden">, replying</span>
																				{:else}
																					<span
																						class="sm-workspace-rows-time sm-workspace-rows-timestamp"
																					>
																						{formatRelativeShort(session.updatedAt, now)}
																					</span>
																				{/if}
																			</span>
																		</a>
																		<span class="sm-workspace-rows-row-actions">
																			<button
																				data-context-menu-trigger=""
																				type="button"
																				class="sm-context-menu-button-row"
																				aria-label={`Session actions for ${session.title}`}
																				aria-haspopup="menu"
																				aria-expanded={menuFor?.id === session.id}
																				style:anchor-name={menuFor?.id === session.id
																					? '--session-menu'
																					: undefined}
																				onclick={(event) =>
																					toggleMenu(session, event.currentTarget)}
																			>
																				<svg class="sm-icon" width="16" height="16" aria-hidden="true">
																					<use href="#sm-icon-ellipsis-outline-regular" />
																				</svg>
																			</button>
																		</span>
																	{/if}
																</div>
																{#if renamingId === session.id && renameError}
																	<div
																		id="rename-error"
																		class="sm-workspace-browser-rename-error rename-error"
																		role="alert"
																	>
																		{renameError}
																	</div>
																{/if}
															</li>
														{/each}
													</ul>
												</section>
											{/each}
										</nav>
									{/if}
								</div>
							</div>
						</div>
					</div>
				{/if}
			</div>
		</div>
		<span class="sm-sidebar-root-scroll-fade" aria-hidden="true"></span>
	</div>

	<div class="sm-sidebar-root-foot-area">
		<div class="sm-sidebar-root-settings-area">
			<div
				class="sm-settings-general-settings-root-trigger-row"
				class:sm-settings-general-settings-root-rail-row={rail}
			>
				<button
					type="button"
					class="sm-settings-general-settings-root-trigger"
					class:sm-settings-general-settings-root-rail={rail}
					aria-label="Settings"
					aria-keyshortcuts="Meta+Comma Control+Comma"
					aria-haspopup="dialog"
					aria-expanded={settingsOpen}
					onclick={onSettings}
				>
					<svg class="sm-icon" width={rail ? 18 : 16} height={rail ? 18 : 16} aria-hidden="true">
						<use href="#sm-icon-settings-outline-medium" />
					</svg>
					{#if !rail}
						<span class="sm-settings-general-chrome-trigger-label">Settings</span>
					{/if}
				</button>
			</div>
		</div>
	</div>
</div>

<div
	bind:this={menuEl}
	popover="auto"
	class="sm-menu-surface sm-menu-list sm-menu-scrollable sm-menu-portal session-menu"
	data-menu-material="translucent"
	data-anchor-side="bottom"
	data-anchor-align="start"
	data-context-menu=""
	data-menu-phase="enter"
	role="menu"
	tabindex="-1"
	aria-label={menuFor ? `Actions for ${menuFor.title}` : 'Session actions'}
	style="position-anchor: --session-menu"
	ontoggle={handleMenuToggle}
	onkeydown={handleMenuKeydown}
>
	<div aria-hidden="true" class="sm-menu-surface-material"></div>
	<div class="sm-menu-viewport" role="presentation">
		<div class="sm-menu-item-wrap">
			<button type="button" role="menuitem" class="sm-menu-item" onclick={startRename}>
				<span aria-hidden="true" class="sm-menu-item-icon">
					<svg class="sm-icon" width="16" height="16" aria-hidden="true">
						<use href="#sm-icon-edit-outline-regular" />
					</svg>
				</span>
				<span class="sm-menu-item-label">Rename</span>
			</button>
		</div>
		<div class="sm-menu-separator" role="separator"></div>
		<div class="sm-menu-item-wrap">
			<button
				type="button"
				role="menuitem"
				class="sm-menu-item sm-menu-danger"
				onclick={askDelete}
			>
				<span aria-hidden="true" class="sm-menu-item-icon">
					<svg class="sm-icon" width="16" height="16" aria-hidden="true">
						<use href="#sm-icon-trash-outline-regular" />
					</svg>
				</span>
				<span class="sm-menu-item-label">Delete</span>
			</button>
		</div>
	</div>
</div>

<dialog
	bind:this={deleteDialog}
	class="sm-modal delete-dialog"
	aria-labelledby="delete-session-title"
	aria-describedby="delete-session-description"
	oncancel={(event) => {
		if (deleting) event.preventDefault();
	}}
>
	<div class="sm-modal-mask" aria-hidden="true" onclick={closeDelete}></div>
	<div class="sm-modal-dialog">
		<div class="sm-modal-content">
			<div class="sm-modal-header">
				<h2 id="delete-session-title" class="sm-modal-title">Delete this session?</h2>
				<button
					type="button"
					class="sm-modal-close"
					aria-label="Close"
					disabled={deleting}
					onclick={closeDelete}
				>
					<svg class="sm-icon" width="14" height="14" aria-hidden="true">
						<use href="#sm-icon-close-outline-regular" />
					</svg>
				</button>
			</div>
			<p id="delete-session-description" class="sm-modal-description">
				“{deleteTarget?.title}” and all of its messages will be removed from this
				machine. This can’t be undone.
			</p>
			<div class="sm-modal-body">
				{#if deleting}
					<div class="sm-workspace-browser-delete-status" role="status">Deleting session…</div>
				{/if}
				{#if deleteError}
					<div class="sm-workspace-browser-rename-error" role="alert">{deleteError}</div>
				{/if}
			</div>
		</div>
		<div class="sm-modal-footer">
			<button
				type="button"
				class="sm-button sm-button-outline sm-button-md"
				bind:this={deleteCancel}
				disabled={deleting}
				onclick={closeDelete}
			>
				Cancel
			</button>
			<button
				type="button"
				class="sm-button sm-button-outline sm-button-md sm-workspace-browser-delete-action"
				disabled={deleting}
				onclick={confirmDelete}
			>
				Delete session
			</button>
		</div>
	</div>
</dialog>

<style>
	/* Design-system parts on different elements than the specimen uses. */
	.brand-link {
		color: inherit;
		text-decoration: none;
	}

	.section-heading {
		margin: 0;
		font: inherit;
	}

	.session-list {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.session-link {
		display: flex;
		align-items: center;
		flex: 1;
		min-width: 0;
		height: 100%;
		color: inherit;
		text-decoration: none;
	}

	.session-link .sm-workspace-rows-title {
		flex: 1;
	}

	.session-link:focus-visible {
		outline: none;
	}

	/* The row, not the link, wears the focus ring, so it covers the actions too. */
	:global(
			html:not([data-input-modality='pointer'])
				.sm-workspace-rows-session-row:has(.session-link:focus-visible)
		) {
		outline: var(--sm-focus-ring-width) solid
			var(--sm-focus-ring-color, var(--sm-alias-state-business-primary));
		outline-offset: -2px;
	}

	/* Text lands where the title sat: the label gap less the field's 2px pad. */
	.rename-field {
		flex: 1;
		margin-inline: calc(var(--sm-sidebar-label-gap) - 2px) 8px;
	}

	.rename-error {
		padding: 2px 12px 6px;
	}

	.result-link {
		color: inherit;
		text-decoration: none;
	}

	/* No status slot in a flat list, so the passage lines up under the title. */
	.result-link .sm-workspace-rows-search-result-meta {
		margin-left: var(--sm-sidebar-label-gap);
	}

	/* Date headings: the session panel's 12px/500 section heads, in tertiary ink. */
	.group-label {
		margin: 0;
		padding: 12px var(--sm-sidebar-row-padding) 4px
			calc(var(--sm-sidebar-row-padding) + var(--sm-sidebar-label-gap));
		/* Sidebar chrome keeps a fixed size, as the design system's sidebar does;
		   only conversation text follows the content size. */
		font-size: 12px;
		line-height: 16px;
		font-weight: 500;
		color: var(--sm-alias-label-tertiary);
	}

	.sm-workspace-browser-group-section:first-child .group-label {
		padding-top: 4px;
	}

	.match {
		background: none;
		color: var(--sm-alias-label-primary);
		font-weight: 500;
	}

	/* Top-layer elements carry UA popover/dialog styles the design system never
	   expected; zero-specificity resets let every design-system rule win. */
	.session-menu:not(:popover-open) {
		display: none;
	}

	:where(.session-menu[popover]) {
		border: 0;
		padding: 0;
		background: transparent;
		color: inherit;
		overflow: visible;
	}

	:where(.delete-dialog) {
		width: auto;
		height: auto;
		max-width: none;
		max-height: none;
		margin: 0;
		border: 0;
		background: transparent;
		color: inherit;
	}

	.delete-dialog:not([open]) {
		display: none;
	}

	.delete-dialog::backdrop {
		background: transparent;
	}
</style>
