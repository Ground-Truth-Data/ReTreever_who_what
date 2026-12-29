<script lang="ts">
// One dog clip cropped to the window the dog crosses in its 2732x2048 frame,
// for the small places (search list, error page) where the full stage would
// leave the dog lost in white. Absent clip facts, it draws nothing.
import FrameClipPlayer from "$gc/FrameClipPlayer.svelte";
import { loadClips, type ClipFacts } from "$gc/frameClips";

let {
	root,
	clip,
	loop = false,
}: {
	root: string;
	clip: string;
	/** Loop while something is pending; otherwise play once and hold the last frame. */
	loop?: boolean;
} = $props();

let facts = $state<ClipFacts | null>(null);

$effect(() => {
	let live = true;
	loadClips(root).then((m) => {
		if (live) facts = m.clips[clip] ?? null;
	});
	return () => {
		live = false;
	};
});
</script>

{#if facts}
	<span class="dog-stage" aria-hidden="true" style:--clip-w="{facts.widthRem}rem">
		<FrameClipPlayer {root} {clip} {facts} {loop} />
	</span>
{/if}

<style>
	.dog-stage {
		--crop-x: 640;
		--crop-y: 520;
		--crop-w: 1360;
		--crop-h: 800;
		position: relative;
		display: block;
		width: calc(var(--clip-w) * var(--crop-w) / 2732);
		max-width: 100%;
		aspect-ratio: 1360 / 800;
		margin: 0 auto;
		overflow: hidden;
	}

	.dog-stage :global(.frame-clip) {
		position: absolute;
		width: calc(100% * 2732 / var(--crop-w)) !important;
		max-width: none;
		left: calc(-100% * var(--crop-x) / var(--crop-w));
		top: calc(-100% * var(--crop-y) / var(--crop-h));
	}
</style>
