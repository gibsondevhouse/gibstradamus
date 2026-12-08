<script lang="ts">
import { highlightCode, normalizeLanguage } from '#lib/utils/shiki';

interface Props {
	code: string;
	lang?: string;
	isStreaming?: boolean;
}

let { code, lang = '', isStreaming = false }: Props = $props();

let wrapped = $state(true);
let copied = $state(false);
let highlightedHtml = $state<string | null>(null);
let copyTimer: ReturnType<typeof setTimeout> | undefined;

const displayLang = $derived(normalizeLanguage(lang) || 'text');

$effect(() => {
	const currentCode = code;
	const currentLang = lang;
	const streaming = isStreaming;
	let cancelled = false;

	const runHighlight = async () => {
		const html = await highlightCode(currentCode, currentLang);
		if (!cancelled && html) {
			highlightedHtml = html;
		}
	};

	if (!streaming) {
		void runHighlight();
		return () => {
			cancelled = true;
		};
	}

	const timer = setTimeout(() => {
		void runHighlight();
	}, 180);

	return () => {
		cancelled = true;
		clearTimeout(timer);
	};
});

async function handleCopy() {
	try {
		await navigator.clipboard.writeText(code);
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

<div
	class="sm-code-block md-code-block sm-code-block-card"
	data-code-wrap={wrapped ? 'true' : 'false'}
>
	<div class="sm-code-block-banner-wrap">
		<div class="sm-code-card-header" data-code-block-banner="true">
			<div class="sm-code-card-heading">
				<span class="sm-code-card-language">{displayLang}</span>
			</div>
			<div class="sm-code-card-actions">
				<button
					type="button"
					class="sm-code-card-action"
					aria-label={wrapped ? 'Disable line wrap' : 'Wrap lines'}
					aria-pressed={wrapped}
					title={wrapped ? 'Disable line wrap' : 'Wrap lines'}
					onclick={() => (wrapped = !wrapped)}
				>
					<svg class="sm-icon" width="14" height="14" aria-hidden="true">
						<use
							href={wrapped
								? '#sm-icon-nowrap-fill-regular'
								: '#sm-icon-wrap-fill-regular'}
						/>
					</svg>
				</button>
				<button
					type="button"
					class="sm-code-card-action"
					aria-label={copied ? 'Copied' : 'Copy code'}
					title={copied ? 'Copied' : 'Copy code'}
					onclick={handleCopy}
				>
					<svg class="sm-icon" width="14" height="14" aria-hidden="true">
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
	<div class="sm-code-block-content" data-code-block-content="true">
		<div>
			{#if highlightedHtml}
				<!-- Trusted: Shiki output passed through sanitizeRenderedHtml (src/lib/utils/shiki.ts). -->
				{@html highlightedHtml}
			{:else}
				<pre
					class="shiki css-variables"
					style="background-color:var(--shiki-background);color:var(--shiki-foreground)"
				><code>{code}</code></pre>
			{/if}
		</div>
	</div>
</div>
