<script lang="ts">
import { sendJson } from '#lib/chat/api';
import { appState } from '#lib/chat/app-state.svelte';
import {
	composeInstructions,
	estimateTokens,
	TRAIT_LEVELS,
	TRAIT_NAMES,
	TRAITS
} from '#lib/chat/instructions';
import type { Settings, TraitLevel, TraitName } from '#lib/types';
import { invalidate } from '$app/navigation';

export type SettingsTab = 'character' | 'about' | 'context';

interface Props {
	settings: Settings;
	tab: SettingsTab;
	onTab: (tab: SettingsTab) => void;
	onClose: () => void;
	/** The context window every request asks for. */
	window: number;
}

let { settings, tab, onTab, onClose, window: windowSize }: Props = $props();

const TABS: { id: SettingsTab; label: string; icon: string }[] = [
	{ id: 'character', label: 'Character', icon: 'personalization-outline' },
	{ id: 'about', label: 'About you', icon: 'user-outline' },
	{ id: 'context', label: 'Context', icon: 'context-injection-outline' }
];

// The panel edits its own copy; each field saves by itself and the saved
// settings come back through the layout's data.
// svelte-ignore state_referenced_locally
let name = $state(settings.name);
// svelte-ignore state_referenced_locally
let greeting = $state(settings.greeting);
// svelte-ignore state_referenced_locally
let personality = $state(settings.personality);
// svelte-ignore state_referenced_locally
let about = $state(settings.about);
// svelte-ignore state_referenced_locally
let traits = $state<Record<TraitName, TraitLevel>>({ ...settings.traits });

let status = $state<'idle' | 'saving' | 'saved'>('idle');
let errors = $state<Partial<Record<string, string>>>({});
let showInstructions = $state(false);
let savedTimer: ReturnType<typeof setTimeout> | undefined;

/** What the model would be told with the values on screen right now. */
const preview = $derived(
	composeInstructions({
		...settings,
		name,
		greeting,
		personality,
		about,
		traits
	})
);
const previewTokens = $derived(estimateTokens(preview));

// ---- Context page ----------------------------------------------------------

// svelte-ignore state_referenced_locally
let whenFull = $state(settings.whenFull);

function setWhenFull(value: Settings['whenFull']) {
	if (whenFull === value) return;
	whenFull = value;
	void save('whenFull', { whenFull: value });
}

/** What Ollama has actually loaded, asked for when the page opens. */
let loaded = $state<
	| { state: 'checking' }
	| { state: 'offline' }
	| { state: 'unloaded' }
	| { state: 'loaded'; tokens: number }
>({ state: 'checking' });

$effect(() => {
	if (tab !== 'context') return;
	let cancelled = false;
	loaded = { state: 'checking' };
	fetch('/api/health')
		.then((response) => response.json())
		.then((body: { ok?: boolean; loadedContext?: number | null }) => {
			if (cancelled) return;
			if (!body.ok) loaded = { state: 'offline' };
			else if (typeof body.loadedContext === 'number') {
				loaded = { state: 'loaded', tokens: body.loadedContext };
			} else loaded = { state: 'unloaded' };
		})
		.catch(() => {
			if (!cancelled) loaded = { state: 'offline' };
		});
	return () => {
		cancelled = true;
	};
});

const number = (value: number) => value.toLocaleString('en-US');

/** Where the open session's window goes. */
const breakdown = $derived.by(() => {
	const used = Math.min(appState.context?.used ?? 0, windowSize);
	// The character rides in every prompt, so it is part of what was used;
	// before the first reply nothing has been measured and it is all there is.
	const character = Math.min(
		estimateTokens(composeInstructions(settings)),
		used || windowSize
	);
	const messages = Math.max(0, used - character);
	const free = Math.max(0, windowSize - Math.max(used, character));
	const share = (tokens: number) =>
		`${Math.max(0, Math.min(100, (tokens / windowSize) * 100))}%`;
	return { character, messages, free, share };
});

let dialog = $state<HTMLDialogElement | undefined>();
$effect(() => {
	const element = dialog;
	if (!element) return;
	element.showModal();
	// Closing hands focus back to whatever opened the panel.
	return () => element.close();
});

async function save(field: string, patch: Record<string, unknown>) {
	status = 'saving';
	errors = { ...errors, [field]: undefined };
	try {
		const response = await sendJson('PATCH', '/api/settings', patch);
		if (!response.ok) {
			const data = (await response.json().catch(() => ({}))) as {
				error?: string;
			};
			errors = {
				...errors,
				[field]: data.error ?? 'That could not be saved.'
			};
			status = 'idle';
			return;
		}
		await invalidate('app:settings');
		status = 'saved';
		clearTimeout(savedTimer);
		savedTimer = setTimeout(() => {
			status = 'idle';
		}, 2000);
	} catch {
		errors = { ...errors, [field]: 'Could not reach the app server.' };
		status = 'idle';
	}
}

/** Saves a text field when it has changed from what is stored. */
function commit(
	field: 'name' | 'greeting' | 'personality' | 'about',
	value: string
) {
	if (value === settings[field]) return;
	void save(field, { [field]: value });
}

function setTrait(trait: TraitName, level: TraitLevel) {
	if (traits[trait] === level) return;
	traits[trait] = level;
	void save(trait, { traits: { [trait]: level } });
}

function handleTraitKeydown(event: KeyboardEvent, trait: TraitName) {
	const index = TRAIT_LEVELS.indexOf(traits[trait]);
	const step =
		event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
	if (step === 0) return;
	event.preventDefault();
	const next = TRAIT_LEVELS[index + step];
	if (!next) return;
	setTrait(trait, next);
	const group = (event.currentTarget as HTMLElement).parentElement;
	group?.querySelectorAll<HTMLButtonElement>('button')[index + step]?.focus();
}

function traitEffect(trait: TraitName): string {
	const level = traits[trait];
	return level === 'mid' ? 'Adds no instruction.' : TRAITS[trait][level];
}
</script>

<dialog
	bind:this={dialog}
	class="settings-dialog"
	aria-labelledby="settings-title"
	oncancel={(event) => {
		event.preventDefault();
		onClose();
	}}
>
	<div class="sm-settings-general-settings-root-overlay" role="presentation">
		<div
			class="sm-settings-general-settings-root-mask"
			aria-hidden="true"
			onclick={onClose}
		></div>
		<div class="sm-settings-general-settings-root-panel">
			<h1 class="sm-settings-general-settings-root-nav-title panel-title" id="settings-title">
				Settings
			</h1>
			<nav class="sm-settings-general-settings-root-nav" aria-label="Settings pages">
				<div class="sm-settings-general-settings-root-nav-list">
					{#each TABS as item (item.id)}
						<button
							type="button"
							class="sm-settings-general-settings-root-nav-cell"
							class:sm-settings-general-settings-root-active={tab === item.id}
							aria-current={tab === item.id ? 'page' : undefined}
							onclick={() => onTab(item.id)}
						>
							<span class="sm-settings-general-settings-root-nav-icon" aria-hidden="true">
								<svg class="sm-icon" width="16" height="16" aria-hidden="true">
									<use href={`#sm-icon-${item.icon}-regular`} />
								</svg>
							</span>
							<span class="sm-settings-general-settings-root-nav-label">{item.label}</span>
						</button>
					{/each}
				</div>
			</nav>

			<div class="sm-settings-general-settings-root-header">
				<div class="sm-settings-general-settings-root-actions">
					<span class="save-status" role="status">
						{status === 'saving' ? 'Saving…' : status === 'saved' ? 'Saved' : ''}
					</span>
				</div>
				<button
					type="button"
					class="sm-settings-general-settings-root-close"
					onclick={onClose}
				>
					<svg class="sm-icon" width="14" height="14" aria-hidden="true">
						<use href="#sm-icon-close-outline-regular" />
					</svg>
					<span class="sm-settings-general-settings-root-hidden-label">Close</span>
				</button>
			</div>

			<div class="sm-settings-general-settings-root-options">
				{#if tab === 'character'}
					<div class="sm-settings-general-general-section">
						<h2 class="sm-settings-general-general-section-title">Character</h2>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-identity"
						>
							<h3 id="group-identity" class="sm-settings-general-general-section-group-title">
								Identity
							</h3>
							<div class="sm-settings-general-general-section-card">
								<div class="sm-fields-field">
									<div class="sm-fields-head">
										<label class="sm-fields-label" for="setting-name">Name</label>
									</div>
									<input
										id="setting-name"
										class="sm-fields-input"
										type="text"
										maxlength="40"
										autocomplete="off"
										bind:value={name}
										aria-invalid={errors.name ? 'true' : undefined}
										aria-describedby="setting-name-note"
										onchange={() => commit('name', name)}
									/>
									{#if errors.name}
										<p id="setting-name-note" class="sm-fields-invalid" role="alert">
											{errors.name}
										</p>
									{:else}
										<p id="setting-name-note" class="sm-fields-hint">
											What it is called in the conversation. The app is still gibstradamus.
										</p>
									{/if}
								</div>
								<div class="sm-fields-field">
									<div class="sm-fields-head">
										<label class="sm-fields-label" for="setting-greeting">Greeting</label>
									</div>
									<input
										id="setting-greeting"
										class="sm-fields-input"
										type="text"
										maxlength="120"
										autocomplete="off"
										placeholder="What would you like to work on?"
										bind:value={greeting}
										aria-invalid={errors.greeting ? 'true' : undefined}
										aria-describedby="setting-greeting-note"
										onchange={() => commit('greeting', greeting)}
									/>
									{#if errors.greeting}
										<p id="setting-greeting-note" class="sm-fields-invalid" role="alert">
											{errors.greeting}
										</p>
									{:else}
										<p id="setting-greeting-note" class="sm-fields-hint">
											The line under its name on an empty session. Leave it blank for none.
										</p>
									{/if}
								</div>
							</div>
						</section>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-traits"
						>
							<h3 id="group-traits" class="sm-settings-general-general-section-group-title">
								Traits
							</h3>
							<div class="sm-settings-general-general-section-card">
								{#each TRAIT_NAMES as trait (trait)}
									<div class="sm-action-cards-settings-row trait-row">
										<div class="trait-copy">
											<div class="sm-action-cards-settings-row-title" id={`trait-${trait}`}>
												{TRAITS[trait].label}
											</div>
											<div class="sm-action-cards-settings-row-description">
												{errors[trait] ?? traitEffect(trait)}
											</div>
										</div>
										<div
											class="sm-segmented-control"
											role="radiogroup"
											aria-labelledby={`trait-${trait}`}
											style:--sm-segment-count="3"
											style:--sm-segment-index={TRAIT_LEVELS.indexOf(traits[trait])}
										>
											<span aria-hidden="true" class="sm-segmented-control-indicator"></span>
											{#each TRAIT_LEVELS as level, index (level)}
												<button
													type="button"
													role="radio"
													class="sm-segmented-control-tab"
													aria-checked={traits[trait] === level}
													tabindex={traits[trait] === level ? 0 : -1}
													onclick={() => setTrait(trait, level)}
													onkeydown={(event) => handleTraitKeydown(event, trait)}
												>
													{TRAITS[trait].stops[index]}
												</button>
											{/each}
										</div>
									</div>
								{/each}
							</div>
						</section>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-personality"
						>
							<h3 id="group-personality" class="sm-settings-general-general-section-group-title">
								Personality
							</h3>
							<div class="sm-settings-general-general-section-card">
								<div class="sm-fields-field">
									<div class="sm-fields-head">
										<label class="sm-fields-label" for="setting-personality">
											In your own words
										</label>
										<span class="count">{personality.length.toLocaleString('en-US')} / 4,000</span>
									</div>
									<textarea
										id="setting-personality"
										class="sm-fields-input text-area"
										rows="6"
										maxlength="4000"
										placeholder="A patient tutor with a dry sense of humour who explains with examples first."
										bind:value={personality}
										aria-invalid={errors.personality ? 'true' : undefined}
										aria-describedby="setting-personality-note"
										onchange={() => commit('personality', personality)}
									></textarea>
									{#if errors.personality}
										<p id="setting-personality-note" class="sm-fields-invalid" role="alert">
											{errors.personality}
										</p>
									{:else}
										<p id="setting-personality-note" class="sm-fields-hint">
											Who it is and how it should behave. Saved when you leave the box.
										</p>
									{/if}
								</div>
							</div>
						</section>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-told"
						>
							<h3 id="group-told" class="sm-settings-general-general-section-group-title">
								What the model is told
							</h3>
							<div class="sm-settings-general-general-section-card told-card">
								<button
									type="button"
									class="told-toggle"
									aria-expanded={showInstructions}
									aria-controls="told-body"
									onclick={() => (showInstructions = !showInstructions)}
								>
									<svg class="sm-icon" width="14" height="14" aria-hidden="true">
										<use
											href={showInstructions
												? '#sm-icon-chevron-down-outline-regular'
												: '#sm-icon-chevron-right-outline-regular'}
										/>
									</svg>
									<span>
										{preview
											? `About ${previewTokens.toLocaleString('en-US')} tokens at the start of every message`
											: 'Nothing yet'}
									</span>
								</button>
								{#if showInstructions}
									<div id="told-body" class="told-body">
										{#if preview}
											<p class="told-text">{preview}</p>
										{:else}
											<p class="sm-fields-hint">
												An untouched character adds no instructions, so it costs nothing
												and the model answers as it normally would.
											</p>
										{/if}
									</div>
								{/if}
							</div>
						</section>
					</div>
				{:else if tab === 'about'}
					<div class="sm-settings-general-general-section">
						<h2 class="sm-settings-general-general-section-title">About you</h2>
						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-about"
						>
							<h3 id="group-about" class="sm-settings-general-general-section-group-title">
								What it always knows
							</h3>
							<div class="sm-settings-general-general-section-card">
								<div class="sm-fields-field">
									<div class="sm-fields-head">
										<label class="sm-fields-label" for="setting-about">Notes</label>
										<span class="count">
											{about.length.toLocaleString('en-US')} / 8,000 · about
											{estimateTokens(about).toLocaleString('en-US')} tokens
										</span>
									</div>
									<textarea
										id="setting-about"
										class="sm-fields-input text-area"
										rows="12"
										maxlength="8000"
										placeholder="What you do, what you are working on, how you like things explained."
										bind:value={about}
										aria-invalid={errors.about ? 'true' : undefined}
										aria-describedby="setting-about-note"
										onchange={() => commit('about', about)}
									></textarea>
									{#if errors.about}
										<p id="setting-about-note" class="sm-fields-invalid" role="alert">
											{errors.about}
										</p>
									{:else}
										<p id="setting-about-note" class="sm-fields-hint">
											Sent with every message, so it counts against the context window.
											These notes stay on this machine. Saved when you leave the box.
										</p>
									{/if}
								</div>
							</div>
						</section>
					</div>
				{:else}
					<div class="sm-settings-general-general-section">
						<h2 class="sm-settings-general-general-section-title">Context</h2>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-window"
						>
							<h3 id="group-window" class="sm-settings-general-general-section-group-title">
								This window
							</h3>
							<div class="sm-settings-general-general-section-card">
								<div class="sm-action-cards-settings-row">
									<div>
										<div class="sm-action-cards-settings-row-title">Asked for</div>
										<div class="sm-action-cards-settings-row-description">
											How much the model can hold at once. Set by OLLAMA_NUM_CTX,
											not here.
										</div>
									</div>
									<span class="figure">{number(windowSize)} tokens</span>
								</div>
								<div class="sm-action-cards-settings-row last-row">
									<div>
										<div class="sm-action-cards-settings-row-title">Loaded right now</div>
										<div class="sm-action-cards-settings-row-description">
											{#if loaded.state === 'loaded' && loaded.tokens !== windowSize}
												Ollama gave the model a different window than the app asked for.
											{:else}
												What Ollama reports for the model in memory.
											{/if}
										</div>
									</div>
									<span
										class="figure"
										class:figure-warn={loaded.state === 'loaded' &&
											loaded.tokens !== windowSize}
										role="status"
									>
										{#if loaded.state === 'checking'}
											Checking…
										{:else if loaded.state === 'offline'}
											Ollama is offline
										{:else if loaded.state === 'unloaded'}
											Not loaded yet
										{:else}
											{number(loaded.tokens)} tokens
										{/if}
									</span>
								</div>
							</div>
						</section>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-usage"
						>
							<h3 id="group-usage" class="sm-settings-general-general-section-group-title">
								Where it goes in the open session
							</h3>
							<div class="sm-settings-general-general-section-card usage-card">
								<div class="sm-conversation-context-meter-bar" aria-hidden="true">
									{#if breakdown.character > 0}
										<span
											class="sm-conversation-context-meter-segment sm-conversation-context-meter-color-system"
											style:width={breakdown.share(breakdown.character)}
										></span>
									{/if}
									{#if breakdown.messages > 0}
										<span
											class="sm-conversation-context-meter-segment sm-conversation-context-meter-color-messages"
											style:width={breakdown.share(breakdown.messages)}
										></span>
									{/if}
								</div>
								<dl class="sm-conversation-context-meter-rows usage-rows">
									<div class="sm-conversation-context-meter-row">
										<dt>
											<span
												class="sm-conversation-context-meter-swatch sm-conversation-context-meter-color-system"
											></span>Character and notes
										</dt>
										<dd>
											{breakdown.character > 0
												? `about ${number(breakdown.character)}`
												: 'none'}
										</dd>
									</div>
									<div class="sm-conversation-context-meter-row">
										<dt>
											<span
												class="sm-conversation-context-meter-swatch sm-conversation-context-meter-color-messages"
											></span>Messages
										</dt>
										<dd>{number(breakdown.messages)}</dd>
									</div>
									<div class="sm-conversation-context-meter-row">
										<dt><span class="sm-conversation-context-meter-swatch free-swatch"></span>Free</dt>
										<dd>{number(breakdown.free)}</dd>
									</div>
								</dl>
								<p class="sm-fields-hint usage-note">
									Counted when a reply finishes. A new session shows only the character.
								</p>
							</div>
						</section>

						<section
							class="sm-settings-general-general-section-group"
							aria-labelledby="group-full"
						>
							<h3 id="group-full" class="sm-settings-general-general-section-group-title">
								When a session is full
							</h3>
							<div class="sm-settings-general-general-section-card">
								<div class="sm-action-cards-settings-row trait-row">
									<div class="trait-copy">
										<div class="sm-action-cards-settings-row-title" id="when-full-label">
											What happens
										</div>
										<div class="sm-action-cards-settings-row-description">
											{#if errors.whenFull}
												{errors.whenFull}
											{:else if whenFull === 'ask'}
												Sending pauses and you choose: compact and continue, or start a
												new session.
											{:else}
												The session is compacted, then your message is sent. Expect a
												pause when it happens.
											{/if}
										</div>
									</div>
									<div
										class="sm-segmented-control"
										role="radiogroup"
										aria-labelledby="when-full-label"
										style:--sm-segment-count="2"
										style:--sm-segment-index={whenFull === 'ask' ? 0 : 1}
									>
										<span aria-hidden="true" class="sm-segmented-control-indicator"></span>
										{#each [['ask', 'Stop and ask'], ['compact', 'Compact'] ] as const as [value, label] (value)}
											<button
												type="button"
												role="radio"
												class="sm-segmented-control-tab"
												aria-checked={whenFull === value}
												tabindex={whenFull === value ? 0 : -1}
												onclick={() => setWhenFull(value)}
												onkeydown={(event) => {
													if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
														event.preventDefault();
														const next = value === 'ask' ? 'compact' : 'ask';
														setWhenFull(next);
														const group = event.currentTarget.parentElement;
														group
															?.querySelectorAll<HTMLButtonElement>('button')
															[next === 'ask' ? 0 : 1]?.focus();
													}
												}}
											>
												{label}
											</button>
										{/each}
									</div>
								</div>
							</div>
							<p class="sm-fields-hint group-note">
								Full means the last reply left less than 5% of the window. Compacting
								asks the model to summarize everything before the last two exchanges.
								Every message stays on screen and searchable; the model gets the
								summary in place of the older ones.
							</p>
						</section>
					</div>
				{/if}
			</div>
		</div>
	</div>
</dialog>

<style>
	/* The native dialog only supplies the top layer and focus handling; the
	   design system's overlay inside it draws everything. */
	:where(.settings-dialog) {
		position: fixed;
		inset: 0;
		width: 100%;
		height: 100%;
		max-width: none;
		max-height: none;
		margin: 0;
		padding: 0;
		border: 0;
		background: transparent;
		color: inherit;
		overflow: visible;
	}

	.settings-dialog::backdrop {
		background: transparent;
	}

	/* The panel title is the dialog's heading; keep the design system's type. */
	.panel-title {
		margin: 0;
	}

	.save-status {
		color: var(--sm-alias-label-tertiary);
		font-size: 12px;
		line-height: 28px;
	}

	.text-area {
		display: block;
		width: 100%;
		height: auto;
		min-height: 96px;
		box-sizing: border-box;
		padding: 8px 12px;
		line-height: 20px;
		resize: vertical;
	}

	.count {
		flex: none;
		color: var(--sm-alias-label-tertiary);
		font-size: 12px;
		line-height: 18px;
		font-variant-numeric: tabular-nums;
	}

	/* A dial keeps its label and control on one line until the panel is too
	   narrow, then the control drops under the label. */
	.trait-row {
		flex-wrap: wrap;
		gap: 12px 24px;
	}

	.trait-row:last-child {
		border-bottom: 0;
	}

	.trait-copy {
		flex: 1 1 160px;
		min-width: 0;
	}

	/* Every dial is the same width, so the four line up as one column. */
	.trait-row .sm-segmented-control {
		flex: none;
		width: 312px;
		max-width: 100%;
	}

	.trait-row .sm-segmented-control-tab {
		padding-inline: 8px;
	}

	/* The dials are radio groups, so the chosen stop is marked with
	   aria-checked; the design system styles aria-selected. */
	.sm-segmented-control-tab[aria-checked='true'] {
		color: var(--sm-alias-label-primary);
	}

	.figure {
		flex: none;
		color: var(--sm-alias-label-secondary);
		font-size: 13px;
		line-height: 20px;
		font-variant-numeric: tabular-nums;
		text-align: end;
	}

	/* A window that is not what was asked for is said in words beside it,
	   and marked in the warning ink. */
	.figure-warn {
		color: var(--sm-alias-state-warn-primary);
	}

	.last-row {
		border-bottom: 0;
	}

	.usage-card {
		padding-block: 6px 12px;
	}

	.usage-rows {
		font-size: 13px;
		line-height: 20px;
	}

	.free-swatch {
		background: var(--sm-alias-interactive-bg-hover);
	}

	.usage-note {
		margin-top: 8px;
	}

	.group-note {
		padding-inline: 16px;
	}

	.told-card {
		padding-block: 6px;
	}

	.told-toggle {
		display: flex;
		align-items: center;
		gap: 6px;
		width: 100%;
		min-height: 32px;
		padding: 0;
		border: 0;
		background: transparent;
		color: var(--sm-alias-label-secondary);
		font: inherit;
		font-size: 13px;
		line-height: 20px;
		font-variant-numeric: tabular-nums;
		text-align: left;
		cursor: pointer;
	}

	@media (hover: hover) {
		.told-toggle:hover {
			color: var(--sm-alias-label-primary);
		}
	}

	.told-body {
		padding: 4px 0 10px 20px;
	}

	.told-text {
		margin: 0;
		color: var(--sm-alias-label-secondary);
		font-size: 13px;
		line-height: 20px;
		white-space: pre-wrap;
		overflow-wrap: anywhere;
	}
</style>
