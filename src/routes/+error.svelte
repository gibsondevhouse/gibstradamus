<script lang="ts">
import { page } from '$app/state';
</script>

<svelte:head>
	<title>{page.status === 404 ? 'Session not found' : 'Something went wrong'} · gibstradamus</title>
</svelte:head>

<main class="sm-conversation-root" data-phase="hero">
	<div class="error-seat">
		<h1 class="error-title">
			{page.status === 404 ? 'Session not found' : 'Something went wrong'}
		</h1>
		<p class="error-body">{page.error?.message}</p>
		<a class="sm-button sm-button-outline sm-button-md" href="/">Start a new session</a>
	</div>
</main>

<style>
	.error-seat {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
		height: 100%;
		padding: 24px;
		text-align: center;
	}

	.error-title {
		margin: 0;
		/* The dialog-title role: the ramp has no size between it and the brand. */
		font-size: calc(16px + var(--sm-content-font-delta, 0px));
		line-height: calc(24px + var(--sm-content-font-delta, 0px));
		font-weight: 500;
		color: var(--sm-alias-label-primary);
	}

	.error-body {
		margin: 0 0 8px;
		max-width: 40ch;
		font-size: var(--sm-content-font-size, 14px);
		line-height: calc(20px + var(--sm-content-font-delta, 0px));
		color: var(--sm-alias-label-secondary);
	}
</style>
