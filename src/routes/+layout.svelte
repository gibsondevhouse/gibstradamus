<script lang="ts">
// The design system as one bundled, minified, hashed stylesheet. Its source
// stays in static/design-system/ as 277 files; this import is the only loader.
import '../../static/design-system/skill-monger.css';
import type { Snippet } from 'svelte';
import { tick } from 'svelte';
import { appState } from '#lib/chat/app-state.svelte';
import SettingsPanel, {
	type SettingsTab
} from '#lib/components/SettingsPanel.svelte';
import Sidebar from '#lib/components/Sidebar.svelte';
import { afterNavigate, pushState } from '$app/navigation';
import type { LayoutData } from './$types';

let { data, children }: { data: LayoutData; children: Snippet } = $props();

const STORAGE_KEY = 'gibstradamus.sidebar-collapsed';

// The frame's geometry from the design system: a 280px sidebar, a 56px rail
// below a 1024px window, and a drawer over the chat below 768px.
let windowWidth = $state(1280);
const drawer = $derived(windowWidth < 768);

/** The owner's explicit choice in the grid; null follows the window width. */
let userCollapsed = $state<boolean | null>(null);
let drawerOpen = $state(false);
let animating = $state(false);
let animatingTimer: ReturnType<typeof setTimeout> | undefined;

const rail = $derived(!drawer && (userCollapsed ?? windowWidth < 1024));
const collapsed = $derived(drawer ? !drawerOpen : rail);
const columns = $derived(
	drawer ? '0px minmax(0, 1fr)' : `${rail ? 56 : 280}px minmax(0, 1fr)`
);

$effect(() => {
	try {
		const saved = localStorage.getItem(STORAGE_KEY);
		if (saved === 'true' || saved === 'false') userCollapsed = saved === 'true';
	} catch {
		// Storage can be unavailable; the width decides.
	}
});

function remember(value: boolean) {
	try {
		localStorage.setItem(STORAGE_KEY, String(value));
	} catch {
		// Not remembered this time.
	}
}

function ease() {
	animating = true;
	clearTimeout(animatingTimer);
	animatingTimer = setTimeout(() => {
		animating = false;
	}, 320);
}

let sidebarCol = $state<HTMLElement | undefined>();
let drawerOpener = $state<HTMLButtonElement | undefined>();

async function toggleSidebar() {
	if (drawer) {
		drawerOpen = !drawerOpen;
		await tick();
		if (drawerOpen) {
			sidebarCol?.querySelector<HTMLElement>('[data-sidebar-toggle]')?.focus();
		} else {
			drawerOpener?.focus();
		}
		return;
	}
	ease();
	userCollapsed = !rail;
	remember(userCollapsed);
}

async function openSearch() {
	if (drawer && !drawerOpen) {
		drawerOpen = true;
	} else if (rail) {
		ease();
		userCollapsed = false;
		remember(false);
	}
	await tick();
	appState.searchRequest += 1;
}

function closeDrawer() {
	if (drawer && drawerOpen) {
		drawerOpen = false;
	}
}

afterNavigate(() => {
	closeDrawer();
});

// The settings panel is a history entry, so Back closes it. The open tab is
// held here and not in page.state: reloading data (which saving a setting
// does) clears page.state and would close the panel mid-edit.
let settingsTab = $state<SettingsTab | null>(null);

function openSettings(tab: SettingsTab = 'character') {
	if (settingsTab) return;
	closeDrawer();
	settingsTab = tab;
	pushState('', { settings: tab });
}

function closeSettings() {
	// Going back fires popstate, which closes the panel.
	if (settingsTab) history.back();
}

async function handlePopState() {
	if (!settingsTab) return;
	settingsTab = null;
	// Hand focus back to the control that opened the panel; the router would
	// otherwise leave it on the page body.
	await tick();
	const trigger = sidebarCol?.querySelector<HTMLElement>(
		'.sm-settings-general-settings-root-trigger'
	);
	if (trigger && !drawer) trigger.focus();
	else document.getElementById('composer-input')?.focus();
}

function handleKeydown(event: KeyboardEvent) {
	const mod = event.metaKey || event.ctrlKey;
	if (mod && !event.shiftKey && !event.altKey && event.key === ',') {
		event.preventDefault();
		openSettings();
		return;
	}
	// The panel is modal: the frame's shortcuts wait until it closes.
	if (settingsTab) return;
	if (
		mod &&
		!event.shiftKey &&
		!event.altKey &&
		event.key.toLowerCase() === 'k'
	) {
		event.preventDefault();
		void openSearch();
	} else if (
		mod &&
		!event.shiftKey &&
		!event.altKey &&
		event.key.toLowerCase() === 'b'
	) {
		event.preventDefault();
		void toggleSidebar();
	} else if (event.key === 'Escape' && drawer && drawerOpen) {
		event.preventDefault();
		void toggleSidebar();
	}
}
</script>

<svelte:window
	bind:innerWidth={windowWidth}
	onkeydown={handleKeydown}
	onpopstate={handlePopState}
/>

<a
	class="skip-link"
	href="#composer-input"
	onclick={(event) => {
		event.preventDefault();
		document.getElementById('composer-input')?.focus();
	}}
>
	Skip to message box
</a>

<div
	class="sm-layout-app-frame"
	style:grid-template-columns={columns}
	data-sidebar-collapsed={collapsed ? 'true' : undefined}
	data-sidebar-drawer={drawer ? 'true' : undefined}
	data-animating={animating ? 'true' : undefined}
>
	<aside
		bind:this={sidebarCol}
		aria-label="Sidebar"
		class="sm-layout-app-frame-sidebar-col"
		style:width={drawer ? 'min(280px, calc(100vw - 48px))' : undefined}
	>
		<Sidebar
			sessions={data.sessions}
			{rail}
			{drawer}
			onToggle={toggleSidebar}
			onExpand={openSearch}
			onNavigate={closeDrawer}
			onSettings={() => openSettings()}
			settingsOpen={Boolean(settingsTab)}
		/>
	</aside>

	{#if drawer}
		<div
			class="sm-layout-app-frame-drawer-mask"
			aria-hidden="true"
			onclick={closeDrawer}
		></div>
		<div class="sm-layout-app-frame-leading-seat">
			<button
				bind:this={drawerOpener}
				type="button"
				class="sm-sidebar-root-icon-button"
				aria-label="Open sidebar"
				aria-expanded={drawerOpen}
				aria-keyshortcuts="Meta+B Control+B"
				onclick={toggleSidebar}
			>
				<svg class="sm-icon" width="16" height="16" aria-hidden="true">
					<use href="#sm-icon-panel-left-outline-regular" />
				</svg>
			</button>
		</div>
	{/if}

	<div class="sm-layout-app-frame-center-col" inert={drawer && drawerOpen}>
		<div class="sm-layout-app-frame-main-panel">
			{@render children()}
		</div>
	</div>
</div>

{#if settingsTab}
	<SettingsPanel
		settings={data.settings}
		window={data.status.numCtx}
		tab={settingsTab}
		onTab={(tab) => (settingsTab = tab)}
		onClose={closeSettings}
	/>
{/if}

<style>
	/* Off screen until focused, then a floating chip in the system's own parts. */
	.skip-link {
		position: fixed;
		top: 8px;
		left: 8px;
		z-index: 2000;
		padding: 6px 12px;
		border-radius: var(--sm-radius-sm);
		background: var(--sm-alias-button-floating-fill);
		box-shadow: var(--sm-elevation-panel);
		color: var(--sm-alias-label-primary);
		/* Chrome, not conversation text: a fixed size. */
		font-size: 13px;
		line-height: 20px;
		text-decoration: none;
		transform: translateY(-200%);
	}

	.skip-link:focus-visible {
		transform: none;
	}
</style>
