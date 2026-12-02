<script lang="ts">
import { m } from "$parent/src/lib/paraglide/messages";

let { src, name }: { src: string; name: string } = $props();

let failed = $state(false);
</script>

{#if !failed}
	<div class="org-logo">
		<img {src} alt={m.ww_rating_org_logo_alt({ name })} onerror={() => (failed = true)} />
	</div>
{/if}

<style>
	.org-logo {
		--tile: clamp(58px, 7vw, 96px);
		flex: none;
		box-sizing: border-box;
		width: var(--tile);
		height: var(--tile);
		padding: calc(var(--tile) * 0.1);
		color: #1d1405;
		background: var(--rtvr-on-dark);
		border: 3px solid var(--color-gold-bar);
		border-radius: 2px;
		outline: 1px solid color-mix(in srgb, currentColor 28%, transparent);
		outline-offset: -7px;
		box-shadow:
			1px 2px 3px rgb(12 8 1 / 0.35),
			4px 7px 14px rgb(12 8 1 / 0.3);
	}

	img {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
	}
</style>
