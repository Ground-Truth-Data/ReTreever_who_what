<script lang="ts" module>
// A platform's mark is its place among every public platform, so the shape it
// draws here is the one it draws on every tab and page. Neighbours in the order
// never share a shape or a fill: the low places are the ones seen side by side.
const SHAPES = {
	circle: { w: 12, d: "M6 1.4a4.6 4.6 0 1 0 0 9.2 4.6 4.6 0 1 0 0-9.2z" },
	square: { w: 12, d: "M1.8 1.8h8.4v8.4H1.8z" },
	triangle: { w: 12, d: "M6 1.2 11.2 10.4H.8z" },
	diamond: { w: 12, d: "M6 .6 11.4 6 6 11.4.6 6z" },
	cross: { w: 12, d: "M4.3 1h3.4v3.3H11v3.4H7.7V11H4.3V7.7H1V4.3h3.3z" },
	pill: { w: 18, d: "M5.4 2.4h7.2a3.6 3.6 0 0 1 0 7.2H5.4a3.6 3.6 0 0 1 0-7.2z" },
	hexagon: { w: 12, d: "M6 .9 10.5 3.4v5.2L6 11.1 1.5 8.6V3.4z" },
	pentagon: { w: 12, d: "M6 .8 11 4.4 9.1 10.4H2.9L1 4.4z" },
	sparkle: { w: 12, d: "M6 .6 7.4 4.6 11.4 6 7.4 7.4 6 11.4 4.6 7.4.6 6 4.6 4.6z" },
	trapezoid: { w: 12, d: "M3 2.4h6l2.2 7.2H.8z" },
	parallelogram: { w: 12, d: "M3.6 2.4h7.6L8.4 9.6H.8z" },
	arrow: { w: 12, d: "M1 1.8h5.6L11 6l-4.4 4.2H1z" },
	dome: { w: 12, d: "M.6 9.6a5.4 5.4 0 0 1 10.8 0z" },
	octagon: { w: 12, d: "M4 1h4l3 3v4l-3 3H4L1 8V4z" },
} as const;
// Places 8 and 9 swap shapes so that 2 and 9, often on one page, are not both triangles.
const ORDER: [keyof typeof SHAPES, "filled" | "hollow"][] = [
	["circle", "filled"],
	["square", "hollow"],
	["triangle", "filled"],
	["diamond", "hollow"],
	["cross", "filled"],
	["pill", "hollow"],
	["hexagon", "filled"],
	["circle", "hollow"],
	["triangle", "hollow"],
	["square", "filled"],
	["diamond", "filled"],
	["cross", "hollow"],
	["pill", "filled"],
	["hexagon", "hollow"],
	["pentagon", "filled"],
	["sparkle", "hollow"],
	["trapezoid", "filled"],
	["parallelogram", "hollow"],
	["arrow", "filled"],
	["dome", "hollow"],
	["octagon", "filled"],
];

/** Twenty-one marks: the first seven shapes filled and hollow, then seven more, each once. A place past them draws a plain chip. */
export const MARKS = ORDER.map(([shape, fill]) => ({ shape, hollow: fill === "hollow", ...SHAPES[shape] }));

export { mark };
</script>

<script lang="ts">
// Where the layers' data comes from, one chip per platform. A pressed chip is
// the one platform whose attributes the layers then show undimmed.
import { m } from "$parent/src/lib/paraglide/messages";
import { fullCount } from "./weedsFormat";
import { safeHref } from "./safeHref";
import type { WeedsAttribute, WeedsAttributes } from "../whoWhatTypes";

let {
	platforms,
	attributes,
	pressed = $bindable(null),
}: {
	platforms: WeedsAttributes["platforms"];
	/** Every attribute of every layer, whatever the bar has narrowed them to. */
	attributes: WeedsAttribute[];
	/** The pressed platform's name; null when none is. */
	pressed?: string | null;
} = $props();

const labelId = $props.id();

const fills = (name: string) => attributes.filter((a) => a.filled > 0 && a.sources.includes(name)).length;
</script>

<!-- No shape for a place past the last mark: nothing is drawn, never another platform's shape. -->
{#snippet mark(place: number | undefined)}
	{@const shape = place === undefined ? undefined : MARKS[place]}
	{#if shape}
		<svg class="src-mark" class:hollow={shape.hollow} viewBox="0 0 {shape.w} 12" aria-hidden="true"><path d={shape.d} /></svg>
	{/if}
{/snippet}

{#if platforms.length > 0}
	<div class="sources" class:lit={pressed !== null} role="group" aria-labelledby={labelId}>
		<span class="sources-label" id={labelId}>{m.ww_rating_weeds_sources()}</span>
		{#each platforms as p (p.name)}
			{@const page = safeHref(p.page)}
			<span class="chip-group" class:linked={page !== null}>
				<button
					type="button"
					class="src-chip"
					data-platform={p.name}
					aria-pressed={pressed === p.name}
					onclick={() => (pressed = pressed === p.name ? null : p.name)}
				>
					{@render mark(p.mark)}{p.name}
					<small>{m.ww_rating_weeds_source_fills({ filled: fullCount(fills(p.name)) })}</small>
				</button>
				{#if page}
					<a class="src-open" href={page} target="_blank" rel="noopener" aria-label={m.ww_rating_weeds_source_open({ name: p.name })}>
						<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M4 2.5h5.5V8M9.2 2.8 2.8 9.2" /></svg>
					</a>
				{/if}
			</span>
		{/each}
	</div>
{/if}

<style>
	.sources {
		flex: none;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px;
		margin: 0 0 12px;
	}

	.sources-label {
		flex: none;
		margin-right: 4px;
		font-family: var(--rt-font-display);
		font-size: 15px;
		letter-spacing: 0.04em;
		color: var(--color-gold-bar);
	}

	.src-chip {
		position: relative;
		flex: none;
		display: inline-flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		padding: 6px 12px 6px 10px;
		font: inherit;
		font-size: 14px;
		line-height: 1.3;
		white-space: nowrap;
		color: var(--rtvr-on-dark);
		background: color-mix(in srgb, var(--color-gold-bar) 10%, transparent);
		border: 1px solid color-mix(in srgb, var(--color-gold-bar) 55%, transparent);
		border-radius: 2px;
		transition:
			background 160ms,
			border-color 160ms,
			color 160ms,
			opacity 160ms;
	}

	button.src-chip {
		cursor: pointer;
	}

	.chip-group {
		flex: none;
		display: inline-flex;
		align-items: stretch;
		transition: opacity 160ms;
	}

	.chip-group.linked .src-chip {
		border-right-width: 0;
		border-radius: 2px 0 0 2px;
	}

	.src-open {
		position: relative;
		flex: none;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		width: 32px;
		color: var(--color-gold-bar);
		background: color-mix(in srgb, var(--color-gold-bar) 4%, transparent);
		border: 1px solid color-mix(in srgb, var(--color-gold-bar) 55%, transparent);
		border-radius: 0 2px 2px 0;
		text-decoration: none;
		transition:
			background 160ms,
			color 160ms,
			border-color 160ms;
	}

	.src-open svg {
		width: 12px;
		height: auto;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.src-open:hover {
		background: var(--color-gold-bar);
		color: #000;
		border-color: var(--color-gold-bar);
	}

	.src-open:focus-visible {
		outline: 2px solid var(--rt-yellow);
		outline-offset: 2px;
	}

	.src-chip small {
		color: color-mix(in srgb, var(--rtvr-on-dark) 58%, transparent);
		font-size: 12px;
		font-variant-numeric: tabular-nums;
	}

	button.src-chip:hover {
		border-color: var(--color-gold-bar);
	}

	button.src-chip:focus-visible {
		outline: 2px solid var(--rt-yellow);
		outline-offset: 2px;
	}

	.src-chip[aria-pressed="true"] {
		background: var(--color-gold-bar);
		border-color: var(--color-gold-bar);
		color: #000;
		font-weight: 500;
	}

	.src-chip[aria-pressed="true"] small {
		color: color-mix(in srgb, #000 70%, transparent);
	}

	.src-chip[aria-pressed="true"] .src-mark {
		color: #000;
	}

	.sources.lit .chip-group:has(.src-chip[aria-pressed="false"]) {
		opacity: 0.55;
	}

	/* The height alone is set: a wide shape stays wide. */
	.src-mark {
		flex: none;
		height: var(--mark-h, 12px);
		width: auto;
		overflow: visible;
		color: var(--color-gold-bar);
		fill: currentColor;
	}

	.src-mark.hollow {
		fill: none;
		stroke: currentColor;
		stroke-width: 1.5;
		stroke-linejoin: round;
	}

	/* On a phone: one line that scrolls sideways, as the tabs do, so the table
	   keeps its rows. The strip's padding holds the 44px touch room the chips
	   and links reach with ::before, and is paid back by its negative margin. */
	@media (max-width: 1023px) {
		.sources {
			flex-wrap: nowrap;
			gap: 6px;
			margin: -10px -3px -4px;
			padding: 10px 3px;
			overflow-x: auto;
			overscroll-behavior-x: contain;
			scrollbar-width: none;
		}

		.sources::-webkit-scrollbar {
			display: none;
		}

		.sources-label {
			font-size: 14px;
		}

		.src-chip {
			gap: 6px;
			padding: 3px 9px 3px 8px;
			font-size: 13px;
		}

		.src-chip::before,
		.src-open::before {
			content: "";
			position: absolute;
			inset: -10px 0;
		}

		.src-open {
			width: 44px;
		}

		button.src-chip:focus-visible {
			outline-offset: 1px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.src-chip,
		.chip-group,
		.src-open {
			transition: none;
		}
	}
</style>
