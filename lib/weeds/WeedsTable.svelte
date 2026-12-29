<script lang="ts">
// An open layer's rows: one per attribute, with how many records publish it
// first, one labelled example beneath, and the points. Every figure is final
// from the first paint.
import { m } from "$parent/src/lib/paraglide/messages";
import { attributeLabel } from "./columnLabels";
import { attributeText, EMPTY, formatShare, fullCount } from "./weedsFormat";
import { cellState, recordsOf } from "./weedsLayers";
import { safeHref } from "./safeHref";
import type { WeedsAttribute } from "../whoWhatTypes";

// Rows the host withholds that the map or the land drawings show instead; every other withheld row is private.
const ON_MAP = new Set([
	"LandTable.landName",
	"LandTable.hectares",
	"LandTable.latitude",
	"LandTable.longitude",
	"PolygonTable.landName",
	"PolygonTable.geometry",
	"PolygonTable.hectaresCalc",
	"PolygonTable.centroid",
]);

let {
	attributes,
	caption,
	lit = null,
	only = null,
	brief = false,
	from = null,
}: {
	attributes: WeedsAttribute[];
	/** The layer's name, for a screen reader. */
	caption: string;
	/** The field of the row at the reading line, or the one a cell click brought here. */
	lit?: string | null;
	/** A platform's name: the rows it does not fill are dimmed. */
	only?: string | null;
	/** A shut layer's rows: a long value keeps to two lines until the layer is opened. */
	brief?: boolean;
	/** The project the layer's examples are taken from, said once above the rows. */
	from?: string | null;
} = $props();
</script>

{#if from}<p class="from">{m.ww_rating_weeds_examples_from({ name: from })}</p>{/if}
<table class="rows" class:brief>
	<caption>{caption}</caption>
	<thead>
		<tr>
			<th scope="col">{m.ww_rating_weeds_col_attribute()}</th>
			<th scope="col">{m.ww_rating_weeds_col_published()}</th>
			<th scope="col" class="points">{m.ww_rating_column_points()}</th>
		</tr>
	</thead>
	<tbody>
		{#each attributes as a (a.field)}
			{@const href = a.kind === "link" ? safeHref(a.example) : null}
			<tr
				class:lit={a.field === lit}
				class:none={a.filled === 0}
				class:dim={only !== null && !(a.filled > 0 && a.sources.includes(only))}
				data-field={a.field}
				tabindex="-1"
			>
				<th scope="row" class="name">{attributeLabel(a)}</th>
				<td class="val {a.kind}">
					{#if a.records > 0}
						<span class="cover">
							<span class="count">{m.ww_rating_weeds_filled_of({ filled: fullCount(a.filled), records: recordsOf(a) })}</span>
							<span class="bar" aria-hidden="true"><i style:width="{Math.round((a.filled / a.records) * 100)}%"></i></span>
						</span>
					{/if}
					{#if a.filled === 0}
						<span class="shown">{a.arrived ? m.ww_rating_weeds_note_arrived({ count: fullCount(a.arrived), n: a.arrived }) : m.ww_rating_weeds_not_published()}</span>
					{:else if a.withheld}
						<span class="shown">{ON_MAP.has(a.field) ? m.ww_rating_panel_on_map() : m.ww_rating_panel_withheld()}</span>
					{:else}
						<span class="eg">
							<small class="tag">{a.elsewhere ? m.ww_rating_weeds_example_elsewhere() : m.ww_rating_weeds_example()}</small>
							{#if href}
								<span class="shown"><a {href} rel="noopener" target="_blank">{attributeText(a)}</a></span>
							{:else if a.kind === "names" && Array.isArray(a.example)}
								<span class="shown">{#each a.example as s, k (k)}{k ? ", " : ""}{s.name}{#if s.scientific}<small class="sci">{s.scientific}</small>{/if}{/each}</span>
							{:else}
								<span class="shown">{attributeText(a)}</span>
							{/if}
						</span>
					{/if}
					{#if a.arrived && a.filled > 0}<small class="in">{m.ww_rating_weeds_note_arrived({ count: fullCount(a.arrived), n: a.arrived })}</small>{/if}
					{#if a.shared}<small class="in">{m.ww_rating_weeds_note_shared()}</small>{/if}
					{#if a.byLength && cellState(a) === "partial"}<small class="in">{m.ww_rating_weeds_note_length()}</small>{/if}
					{#if cellState(a) === "unearned"}<small class="in">{a.noPlantings ? m.ww_rating_weeds_note_no_plantings() : m.ww_rating_weeds_state_unearned()}</small>{/if}
				</td>
				<td class="points">
					{#if a.pointsAwarded === null || a.pointsAvailable === null}
						{EMPTY}
					{:else}
						{@const share = formatShare(a.pointsAwarded, a.pointsAvailable)}
						<b class="earned">{share ?? EMPTY}</b>
						<span class="of">{m.ww_rating_tally_total({ earned: fullCount(a.pointsAwarded), offered: fullCount(a.pointsAvailable) })}</span>
					{/if}
				</td>
			</tr>
		{/each}
	</tbody>
</table>

<style>
	.rows {
		width: 100%;
		border-collapse: collapse;
		table-layout: fixed;
		font-family: var(--rt-font-web);
		font-size: 15.5px;
		line-height: 1.3;
		color: var(--rtvr-on-dark);
	}

	caption {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip-path: inset(50%);
	}

	th,
	td {
		padding: 10px 10px 10px 0;
		text-align: left;
		vertical-align: top;
		border-top: 1px solid color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
	}

	thead th {
		padding-top: 12px;
		padding-bottom: 8px;
		border-top: 0;
		color: var(--color-gold-bar);
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
	}

	thead th:first-child,
	.name {
		width: 34%;
		padding-left: 12px;
	}

	thead th.points,
	td.points {
		width: 9.5rem;
		padding-right: 0;
		text-align: right;
		white-space: nowrap;
	}

	.name {
		font-weight: 500;
		overflow-wrap: anywhere;
	}

	.name::before {
		content: "";
		display: inline-block;
		width: 9px;
		height: 9px;
		margin-right: 9px;
		box-sizing: border-box;
		background: var(--color-gold-shard);
		border: 1px solid var(--color-gold-shard);
	}

	tr.none .name::before {
		background: transparent;
		border: 1px dashed color-mix(in srgb, var(--rtvr-on-dark) 40%, transparent);
	}

	tr.none th,
	tr.none td {
		color: color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
	}

	.val {
		overflow-wrap: anywhere;
	}

	.shown {
		display: block;
	}

	.brief .shown {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		overflow: hidden;
	}

	.from {
		margin: 0 0 6px 12px;
		font-family: var(--rt-font-web);
		font-size: 13px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
	}

	.cover {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		margin-bottom: 5px;
	}

	.count {
		font-weight: 600;
		font-variant-numeric: tabular-nums;
	}

	.bar {
		flex: none;
		width: 64px;
		height: 4px;
		background: color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
	}

	.bar i {
		display: block;
		height: 100%;
		background: var(--color-gold-shard);
	}

	.eg {
		display: flex;
		align-items: baseline;
		gap: 8px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 72%, transparent);
		font-size: 14px;
	}

	.tag {
		flex: none;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--color-gold-bar);
	}

	.eg .shown {
		min-width: 0;
		flex: 1;
	}

	.in {
		display: block;
		margin-top: 1px;
		font-size: 13px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
		font-variant-numeric: tabular-nums;
	}

	.sci {
		margin-left: 0.3em;
		font-size: var(--rt-fs-meta);
	}

	.earned {
		font-family: var(--rt-font-display);
		font-weight: 400;
		font-size: 21px;
		color: var(--color-gold-shard);
		font-variant-numeric: tabular-nums;
	}

	tr.none .earned {
		color: color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
	}

	.of {
		display: block;
		margin-top: 1px;
		font-size: 13px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
		font-variant-numeric: tabular-nums;
	}

	a {
		color: var(--rtvr-on-dark);
		text-decoration: underline;
		text-decoration-color: var(--color-gold-bar);
		text-underline-offset: 3px;
	}

	a:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 1px;
	}

	tbody tr {
		transition: opacity 180ms;
	}

	tbody tr.dim {
		opacity: 0.28;
	}

	tbody tr:focus {
		outline: none;
	}

	tbody tr:focus-visible {
		outline: 2px solid var(--rtvr-on-dark);
		outline-offset: -2px;
	}

	/* The lit row marks a place only: a tint, a gold edge, a gold name. */
	tr.lit th,
	tr.lit td {
		background: color-mix(in srgb, var(--color-gold-shard) 12%, transparent);
	}

	tr.lit .name {
		color: var(--rt-yellow);
		box-shadow: inset 3px 0 0 var(--color-gold-shard);
	}

	/* A phone reads a row in two lines: the name and its points, then what was published under them. */
	@media (max-width: 980px) {
		thead {
			position: absolute;
			width: 1px;
			height: 1px;
			overflow: hidden;
			clip-path: inset(50%);
		}

		.rows,
		tbody {
			display: block;
		}

		tbody tr {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			column-gap: 12px;
			padding: 10px 0;
			border-top: 1px solid color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
		}

		tbody th,
		tbody td {
			padding: 0;
			border: 0;
		}

		tbody .name {
			width: auto;
		}

		tbody td.val {
			grid-column: 1 / -1;
			grid-row: 2;
			padding: 4px 0 0 30px;
		}

		tbody td.points {
			width: auto;
			padding-right: 0;
		}

		tr.lit {
			background: color-mix(in srgb, var(--color-gold-shard) 12%, transparent);
			box-shadow: inset 3px 0 0 var(--color-gold-shard);
		}

		tr.lit th,
		tr.lit td {
			background: none;
		}

		tr.lit .name {
			box-shadow: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		tbody tr {
			transition: none;
		}
	}
</style>
