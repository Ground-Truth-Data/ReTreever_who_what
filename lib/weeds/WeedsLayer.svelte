<script lang="ts">
// One soil layer: a header that opens it, and under it either one cell per
// attribute (a quiet line when nothing is published, the rows when it is small) or, open, the rows with everything the layer holds besides.
import shovelUrl from "../assets/pub-Rtvr/rating/shovel-highballer.webp";
import { m } from "$parent/src/lib/paraglide/messages";
import { attributeLabel } from "./columnLabels";
import { cellName, cellState, earnedShare, layerTotals, SMALL_LAYER } from "./weedsLayers";
import { EMPTY, formatShare, fullCount } from "./weedsFormat";
import { TABLE_LABELS } from "./tallyMath";
import WeedsTable from "./WeedsTable.svelte";
import WeedsExtras from "./WeedsExtras.svelte";
import type { WeedsAttribute, WeedsAttributes, WeedsRow, WeedsTable as WeedsTableName } from "../whoWhatTypes";

let {
	table,
	answer = undefined,
	failed = false,
	shown,
	open,
	lit = null,
	only = null,
	empty = false,
	withExtras = true,
	gone = false,
	rows = undefined,
	ontoggle,
	oncell,
	onretry,
	whoOrg = undefined,
	whereLand = undefined,
	onopenproject = undefined,
}: {
	table: WeedsTableName;
	/** Absent while the table is still on its way. */
	answer?: WeedsAttributes;
	failed?: boolean;
	/** The attributes the switch and the bar leave on show. */
	shown: WeedsAttribute[];
	open: boolean;
	/** The field of this layer's lit row, when it holds one. */
	lit?: string | null;
	only?: string | null;
	/** The Missing switch is on and nothing here is missing. */
	empty?: boolean;
	/** What the layer holds under its rows; the Missing switch leaves it out. */
	withExtras?: boolean;
	/** The bar is filtering and nothing here matches: the layer stands aside. */
	gone?: boolean;
	rows?: WeedsRow[];
	ontoggle: () => void;
	oncell: (field: string) => void;
	onretry: () => void;
	whoOrg?: (key: string) => string;
	whereLand?: (segment: string) => string;
	onopenproject?: (projectKey: string, name?: string) => void;
} = $props();

const bodyId = $props.id();
const totals = $derived(answer ? layerTotals(answer.attributes) : null);
const name = $derived(TABLE_LABELS[table]);
</script>

<article class="layer" class:open class:bare={totals !== null && totals.filled === 0} id="layer-{table}" data-table={table} hidden={gone}>
	<h2 class="hwrap">
		<button type="button" class="head" aria-expanded={open} aria-controls={bodyId} onclick={ontoggle}>
			<img class="dig" src={shovelUrl} alt="" draggable="false" />
			<span class="title">
				<span class="name">{name}</span>
				{#if answer && totals}
					<span class="sub">{m.ww_rating_weeds_attributes_filled({ filled: totals.filled, count: answer.attributes.length })}</span>
				{/if}
			</span>
			<span class="pts">
				{#if totals}
					<b>{formatShare(totals.earned, totals.worth) ?? EMPTY}</b>
					<span class="raw">{m.ww_rating_tally_total({ earned: fullCount(totals.earned), offered: fullCount(totals.worth) })}</span>
				{/if}
				<em>{open ? m.ww_rating_weeds_close() : m.ww_rating_weeds_dig_in()}</em>
			</span>
		</button>
	</h2>
	<div id={bodyId} class="body" aria-busy={!answer && !failed}>
		{#if answer}
			{#if empty}
				<p class="empty">{m.ww_rating_weeds_nothing_missing()}</p>
			{:else if open}
				<div class="detail">
					{#if shown.length > 0}<WeedsTable attributes={shown} caption={name} {lit} {only} from={answer.exampleFrom} />{/if}
					{#if withExtras}<WeedsExtras {answer} {rows} {whoOrg} {whereLand} {onopenproject} />{/if}
				</div>
			{:else if shown.length > 0 && totals && totals.filled === 0}
				<p class="none">{m.ww_rating_weeds_nothing_published({ names: shown.map((a) => attributeLabel(a)).join(", ") })}</p>
			{:else if shown.length > 0 && answer.attributes.length <= SMALL_LAYER}
				<div class="detail"><WeedsTable attributes={shown} caption={name} {lit} {only} from={answer.exampleFrom} brief /></div>
			{:else if shown.length > 0}
				<div class="cells">
					{#each shown as a (a.field)}
						<button
							type="button"
							class="cell {cellState(a)}"
							class:dim={only !== null && !(a.filled > 0 && a.sources.includes(only))}
							style:--w="{Math.round(earnedShare(a) * 100)}%"
							aria-label={cellName(attributeLabel(a), a)}
							onclick={() => oncell(a.field)}
						>
							{attributeLabel(a)}
							<small>{formatShare(a.pointsAwarded, a.pointsAvailable) ?? EMPTY}</small>
						</button>
					{/each}
				</div>
			{/if}
		{:else if failed}
			<div class="state">
				<p class="state-line">{m.ww_rating_weeds_failed()}</p>
				<button type="button" class="retry" onclick={onretry}>{m.ww_rating_weeds_retry()}</button>
			</div>
		{:else}
			<p class="note">{m.ww_rating_weeds_digging()}</p>
		{/if}
	</div>
</article>

<style>
	.layer {
		min-width: 0;
		background: color-mix(in srgb, #000 88%, transparent);
		border: 1px solid color-mix(in srgb, var(--color-gold-bar) 50%, transparent);
		border-radius: 2px;
		box-shadow: 0 6px 18px rgb(0 0 0 / 0.45);
		font-family: var(--rt-font-web);
		color: var(--rtvr-on-dark);
		/* A tab click lands the layer's head clear of the docked strip. */
		scroll-margin-top: calc(var(--dock-top, 5rem) + 10px);
	}

	.layer.bare {
		border-color: color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
	}

	.hwrap {
		margin: 0;
		font: inherit;
	}

	/* An open layer's header docks under the strip. Opaque, with a floor reaching up past the seam, so no row shows above or between. */
	.layer.open .hwrap {
		position: sticky;
		top: var(--dock-top, 5rem);
		z-index: 3;
		background: var(--rtvr-ink);
		border-bottom: 1px solid color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
		box-shadow: 0 -4px 0 var(--rtvr-ink);
	}

	.head {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 14px;
		width: 100%;
		padding: 14px 18px 12px 14px;
		margin: 0;
		background: none;
		border: 0;
		color: inherit;
		font: inherit;
		text-align: left;
		cursor: pointer;
	}

	.head:focus-visible {
		outline: 2px solid var(--rtvr-on-dark);
		outline-offset: -2px;
	}

	.dig {
		height: 50px;
		width: auto;
		filter: drop-shadow(0 1px 2px rgb(0 0 0 / 0.7));
		transform-origin: 50% 90%;
		transition: transform 320ms cubic-bezier(0.16, 1, 0.3, 1);
	}

	.layer.open .dig {
		transform: translateY(7px) rotate(-14deg);
	}

	.title {
		min-width: 0;
	}

	.name {
		display: block;
		font-family: var(--rt-font-display);
		font-size: 27px;
		line-height: 1.05;
		letter-spacing: 0.01em;
		color: var(--color-gold-shard);
	}

	.sub {
		display: block;
		margin-top: 3px;
		font-size: 14px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
		font-variant-numeric: tabular-nums;
	}

	.pts {
		text-align: right;
		white-space: nowrap;
		font-size: 14px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
		font-variant-numeric: tabular-nums;
	}

	.pts b {
		font-family: var(--rt-font-display);
		font-weight: 400;
		font-size: 27px;
		color: var(--color-gold-shard);
	}

	.pts .raw {
		display: block;
		font-size: 13px;
	}

	.pts em {
		display: block;
		font-style: normal;
		font-size: 13px;
		color: var(--color-gold-bar);
	}

	.cells {
		display: flex;
		flex-wrap: wrap;
		gap: 7px;
		padding: 14px 18px 18px 14px;
	}

	.cell {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		min-height: 34px;
		padding: 6px 10px;
		border: 1px solid var(--color-gold-shard);
		border-radius: 2px;
		background: var(--color-gold-shard);
		color: var(--rtvr-ink);
		font: 500 14.5px/1.2 var(--rt-font-web);
		cursor: pointer;
	}

	.cell small {
		font-size: 13px;
		font-weight: 600;
		opacity: 0.72;
		font-variant-numeric: tabular-nums;
	}

	.cell.partial {
		background: linear-gradient(
			90deg,
			color-mix(in srgb, var(--color-gold-shard) 36%, transparent) var(--w),
			color-mix(in srgb, var(--color-gold-shard) 8%, transparent) var(--w)
		);
		color: var(--rtvr-on-dark);
	}

	.cell.partial small {
		color: var(--color-gold-shard);
		opacity: 1;
	}

	.cell.unearned {
		background: transparent;
		border: 1px dashed var(--color-gold-shard);
		color: var(--rtvr-on-dark);
	}

	.cell.unearned small {
		color: var(--color-gold-shard);
		opacity: 1;
	}

	.cell.missing {
		background: transparent;
		border: 1px dashed color-mix(in srgb, var(--rtvr-on-dark) 40%, transparent);
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
		font-weight: 400;
	}

	.cell.missing small {
		color: color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
		opacity: 1;
	}

	.cell.dim {
		opacity: 0.28;
	}

	.cell:hover {
		filter: brightness(1.12);
	}

	.cell.missing:hover {
		border-color: var(--rtvr-on-dark);
		color: var(--rtvr-on-dark);
		filter: none;
	}

	.cell:focus-visible {
		outline: 2px solid var(--rtvr-on-dark);
		outline-offset: 2px;
	}

	.detail {
		padding: 4px 18px 18px 14px;
	}

	.empty,
	.none,
	.note {
		margin: 0;
		padding: 0 18px 16px 14px;
		font-size: 14px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
	}

	.state {
		display: flex;
		flex-direction: column;
		align-items: flex-start;
		gap: 10px;
		padding: 0 18px 16px 14px;
	}

	.state-line {
		margin: 0;
		font-size: 15px;
	}

	.retry {
		min-height: 44px;
		padding: 6px 14px;
		border: 1px solid var(--color-gold-bar);
		border-radius: 3px;
		background: transparent;
		color: var(--color-gold-bar);
		font: 600 13px var(--rt-font-web);
		letter-spacing: 0.04em;
		cursor: pointer;
	}

	.retry:hover {
		background: color-mix(in srgb, var(--color-gold-bar) 14%, transparent);
	}

	.retry:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 2px;
	}

	@media (max-width: 980px) {
		.cells {
			gap: 8px;
			padding-right: 12px;
		}

		.cell {
			min-height: 44px;
			padding: 8px 12px;
		}

		.head {
			gap: 10px;
			padding-right: 12px;
		}

		.name,
		.pts b {
			font-size: 23px;
		}

		.dig {
			height: 36px;
		}

		.detail {
			padding-right: 12px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.dig {
			transition: none;
		}
	}
</style>
