<script lang="ts">
// Beside the weeds table, in Where's marker-box dress: what the active row's
// attribute is worth, how many records publish it, and the points still open.
import { untrack } from "svelte";
import { m } from "$parent/src/lib/paraglide/messages";
import { attributeLabel } from "./columnLabels";
import { localizeHref } from "$parent/src/lib/paraglide/runtime";
import { attributeText, EMPTY, formatCell, formatWeedsDate, fullCount, linkLabel } from "./weedsFormat";
import { safeHref } from "./safeHref";
import { TABLE_LABELS } from "./tallyMath";
import { mark } from "./WeedsSources.svelte";
import type { WeedsAttribute, WeedsAttributes, WeedsTable } from "../whoWhatTypes";

type Named = NonNullable<WeedsAttributes["named"]>;
type Claim = Named["claims"][number];
type Lands = NonNullable<WeedsAttributes["lands"]>;

let {
	attribute,
	table,
	platforms = undefined,
	named = undefined,
	whoOrg = undefined,
	lands = undefined,
	whereLand = undefined,
	open = $bindable(false),
}: {
	/** The table's active row; absent before the reader reaches the table. */
	attribute: WeedsAttribute | undefined;
	table: WeedsTable;
	/** The answer's platforms, for the mark beside each one that fills the attribute. */
	platforms?: WeedsAttributes["platforms"];
	/** The Stakeholders answer's who-does-what; absent on every other tab. */
	named?: WeedsAttributes["named"];
	/** The host's org rating page; absent, org names are plain text. */
	whoOrg?: (key: string) => string;
	/** The Sites answer's lands; absent on every other tab. */
	lands?: WeedsAttributes["lands"];
	/** The host's land page on Where; absent, lands are not linked. */
	whereLand?: (segment: string) => string;
	/** Under 1024px: the whole panel is shown, in place of the table; otherwise only its gist strip. */
	open?: boolean;
} = $props();

const bodyId = $props.id();
let gistEl = $state<HTMLButtonElement>();

// A new tab is a new table: the reader lands back on its rows.
$effect(() => {
	void table;
	untrack(() => (open = false));
});

function shut() {
	open = false;
	gistEl?.focus();
}

// Past this many records one cell each stops reading as a count; a single bar says the same.
const CELLS_MAX = 24;
// The gist's cells share a line with its "more" label, so they give way to the bar sooner.
const TICKS_MAX = 12;

// Keyed by the record table a field belongs to, the part of `field` before the dot.
const NOUNS: Record<string, (inputs: { count: string; n: number }) => string> = {
	ProjectTable: m.ww_rating_panel_n_project,
	CropTable: m.ww_rating_panel_n_crop,
	SpeciesTable: m.ww_rating_panel_n_species,
	PlantingTable: m.ww_rating_panel_n_planting,
	LandTable: m.ww_rating_panel_n_land,
	PolygonTable: m.ww_rating_panel_n_polygon,
	SurveyTable: m.ww_rating_panel_n_survey,
	MiscTable: m.ww_rating_panel_n_misc,
	OrganizationTable: m.ww_rating_panel_n_organization,
	StakeholderTable: m.ww_rating_panel_n_stakeholder,
	ClaimTable: m.ww_rating_panel_n_claim,
	SourceTable: m.ww_rating_panel_n_source,
};

/** "4 organizations"; a record table with no words here reads as the bare count. */
function recordsOf(a: WeedsAttribute): string {
	const noun = NOUNS[a.field.split(".")[0]];
	return noun ? noun({ count: fullCount(a.records), n: a.records }) : fullCount(a.records);
}

const scored = $derived(attribute && attribute.pointsAwarded !== null && attribute.pointsAvailable !== null);
// Open points are what the reader can check against the two figures shown, so both are rounded first.
const openPts = $derived(
	attribute && scored ? Math.round(attribute.pointsAvailable as number) - Math.round(attribute.pointsAwarded as number) : 0,
);
// What the row is worth as the panel shows it, whole: the plural follows the figure the reader sees.
const worth = $derived(attribute && scored ? Math.round(attribute.pointsAvailable as number) : 0);
// Stands in for {points} so the figure can be set apart from the words around it, in any word order.
const MARK = "\u0000";
const around = (text: string): [string, string] => [text.slice(0, text.indexOf(MARK)), text.slice(text.indexOf(MARK) + MARK.length)];
const lit = $derived(attribute ? Math.min(attribute.filled, attribute.records) : 0);

/** The scope's projects with no record that fills the attribute; 0 where the answer does not count projects. */
const withoutOf = (a: WeedsAttribute) => (a.projects !== undefined && a.projectsFilled !== undefined ? Math.max(0, a.projects - a.projectsFilled) : 0);

/**
 * Why open points were not earned, when the counts say. A project that publishes none loses at least what one blank
 * record does, so of the two the larger count explains more; a blank record costs nothing where a table is scored once.
 */
function reasonOf(a: WeedsAttribute): "blank" | "projects" | "none" {
	const blank = a.records - Math.min(a.filled, a.records);
	const without = withoutOf(a);
	if (without > 0 && (a.scoredOnce || without >= blank)) return "projects";
	return blank > 0 && !a.scoredOnce ? "blank" : "none";
}
const href = $derived(attribute?.kind === "link" ? safeHref(attribute.example) : null);

// Which Stakeholders rows list who does what, and how. Contact rows are withheld and list nothing.
const ORG_LISTS: Record<string, "roles" | "orgs" | "website" | "treesAYear"> = {
	"StakeholderTable.stakeholderCategory": "roles",
	"OrganizationTable.organizationName": "orgs",
	"OrganizationTable.website": "website",
	"OrganizationTable.treeCapAnnualQty": "treesAYear",
};
const CLAIM_LISTS: Record<string, (c: Claim) => string | null> = {
	"ClaimTable.claimQty": (c) => (c.trees === null ? null : m.ww_rating_panel_trees({ count: fullCount(c.trees), n: c.trees })),
	"ClaimTable.claimHectares": (c) => (c.hectares === null ? null : m.ww_rating_panel_hectares({ count: fullCount(c.hectares) })),
	"ClaimTable.claimSites": (c) => (c.sites === null ? null : m.ww_rating_panel_sites({ count: fullCount(c.sites), n: c.sites })),
	"ClaimTable.claimDt": (c) => (c.on === null ? null : formatWeedsDate(c.on)),
};

const orgList = $derived(named && attribute && !attribute.withheld ? ORG_LISTS[attribute.field] : undefined);
const claimValue = $derived(named && attribute && !attribute.withheld ? CLAIM_LISTS[attribute.field] : undefined);
const orgHref = (whoKey: string | null) => (whoKey && whoOrg ? localizeHref(whoOrg(whoKey)) : null);

// The Sites rows about a land itself, its name, area and shape, draw that land.
const LAND_ROWS = new Set([
	"LandTable.landName",
	"LandTable.hectares",
	"PolygonTable.landName",
	"PolygonTable.geometry",
	"PolygonTable.hectaresCalc",
]);
// Where draws these; survey plots it does not, so Plot centre stays private.
const ON_MAP = new Set(["LandTable.latitude", "LandTable.longitude", "PolygonTable.centroid"]);

const drawsLand = $derived(!!lands && !!attribute && LAND_ROWS.has(attribute.field));
// Back to the largest land whenever a new answer arrives.
let pick = $derived.by(() => {
	void lands;
	return 0;
});
const shown = $derived(lands?.shaped[pick]);
const landHref = (where: string | null) => (where !== null && whereLand ? localizeHref(whereLand(where)) : null);

/** A land's rings as one path, in a tight view of its points; the stroke stays `px` wide at `w`×`h`. */
function shapeOf(outline: Lands["shaped"][number]["outline"], w: number, h: number, px: number) {
	const pts = outline.flat();
	const xs = pts.map((p) => p[0]);
	const ys = pts.map((p) => p[1]);
	const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	// A land drawn as one box unit still needs a view to sit in.
	const pad = Math.max(x1 - x0, y1 - y0, 1) * 0.08;
	const vw = x1 - x0 + 2 * pad;
	const vh = y1 - y0 + 2 * pad;
	return {
		viewBox: `${x0 - pad} ${y0 - pad} ${vw} ${vh}`,
		stroke: px / Math.min(w / vw, h / vh),
		d: outline.map((ring) => `M${ring.map(([x, y]) => `${x} ${y}`).join("L")}Z`).join(""),
	};
}

const showsValue = $derived(
	attribute && !attribute.withheld && attribute.filled > 0 && attribute.example !== null && !orgList && !claimValue && !drawsLand,
);
</script>

{#snippet shape(outline: Lands["shaped"][number]["outline"], w: number, h: number, px: number)}
	{#if outline.length > 0}
		{@const s = shapeOf(outline, w, h, px)}
		<svg viewBox={s.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path class="land-line" pathLength="1" stroke-width={s.stroke} d={s.d} /></svg>
	{/if}
{/snippet}

{#snippet org(name: string, whoKey: string | null)}
	{@const to = orgHref(whoKey)}
	{#if to}<a class="org-name" href={to}>{name}</a>{:else}<span class="org-name">{name}</span>{/if}
{/snippet}

{#snippet more(count: number)}
	{#if count > 0}<p class="more">{m.ww_rating_panel_more({ count: fullCount(count) })}</p>{/if}
{/snippet}

<!-- One cell per record while they still read as a count; past that, one bar. -->
{#snippet filledCells(a: WeedsAttribute, cell: "cell" | "tick" | "bar")}
	{#if cell !== "bar" && a.records <= CELLS_MAX}
		<span class="{cell}s" aria-hidden="true">
			{#each { length: a.records } as _, k (k)}
				<span class={cell} class:on={k < lit && !a.withheld} class:hid={k < lit && a.withheld}></span>
			{/each}
		</span>
	{:else}
		<span class="bar" class:hid={a.withheld} aria-hidden="true">
			<span class="fill" style:width="{a.records ? (lit / a.records) * 100 : 0}%"></span>
		</span>
	{/if}
{/snippet}

{#snippet openLine(a: WeedsAttribute, tag: "p" | "span", cls: string)}
	{#if a.filled === 0}
		{@const [before, after] = around(m.ww_rating_panel_unfilled({ points: MARK, n: worth }))}
		<svelte:element this={tag} class={cls}>{before}<b>{fullCount(worth)}</b>{after}</svelte:element>
	{:else if openPts <= 0}
		<svelte:element this={tag} class="{cls} full">{m.ww_rating_panel_full()}</svelte:element>
	{:else}
		{@const why = reasonOf(a)}
		{@const [before, after] = around(
			why === "blank"
				? m.ww_rating_panel_open_blank({ points: MARK, n: openPts, blank: fullCount(a.records - lit), records: recordsOf(a) })
				: why === "projects"
					? m.ww_rating_panel_open_projects({ points: MARK, n: openPts, without: fullCount(withoutOf(a)), projects: m.ww_rating_panel_n_project({ count: fullCount(a.projects as number), n: a.projects as number }) })
					: m.ww_rating_panel_open({ points: MARK, n: openPts }),
		)}
		<svelte:element this={tag} class={cls} data-why={why}>{before}<b>{fullCount(openPts)}</b>{after}</svelte:element>
	{/if}
{/snippet}

<aside class="weeds-panel" class:gisted={!!attribute} class:open aria-label={m.ww_rating_panel_label()} data-field={attribute?.field}>
	{#if attribute}
		<!-- Under 1024px only: the strip the reader taps for the rest. -->
		<button type="button" class="gist" aria-expanded={open} aria-controls={bodyId} bind:this={gistEl} onclick={() => (open = !open)}>
			{#key attribute.field}
				<span class="gist-in swap">
					<span class="gist-head">
						<span class="gist-title">{attributeLabel(attribute)}</span>
						<span class="gist-score">
							{#if scored}
								<b>{fullCount(attribute.pointsAwarded as number)}</b> / {fullCount(attribute.pointsAvailable as number)}
							{:else}
								<b>{EMPTY}</b>
							{/if}
						</span>
					</span>
					<span class="gist-mid">
						{@render filledCells(attribute, attribute.records <= TICKS_MAX ? "tick" : "bar")}
						<span class="gist-more">
							<span class="gist-more-words">{m.ww_rating_panel_tell_more()}</span>
							<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1 1.5 6 6.5 11 1.5" /></svg>
						</span>
					</span>
					{#if scored}{@render openLine(attribute, "span", "gist-open")}{/if}
				</span>
			{/key}
		</button>
	{/if}
	<div class="body" id={bodyId}>
		{#if attribute}
			<button type="button" class="shut" onclick={shut}>
				<svg viewBox="0 0 8 12" aria-hidden="true"><path d="M6.5 1 1.5 6 6.5 11" /></svg>
				{m.ww_rating_panel_back()}
			</button>
			{#key attribute.field}
				<div class="swap">
					<p class="eyebrow">{TABLE_LABELS[table]} · {recordsOf(attribute)}</p>
					<div class="head">
						<h3 class="title">{attributeLabel(attribute)}</h3>
						<p class="score">
							{#if scored}
								<span class="awarded">{fullCount(attribute.pointsAwarded as number)}</span>
								<span class="available">/ {fullCount(attribute.pointsAvailable as number)}</span>
								<span class="unit">{m.ww_rating_panel_points()}</span>
							{:else}
								<span class="awarded">{EMPTY}</span>
							{/if}
						</p>
					</div>

					<div class="records">
						{@render filledCells(attribute, "cell")}
						<p class="caption">{m.ww_rating_panel_filled({ filled: fullCount(attribute.filled), records: recordsOf(attribute) })}</p>
					</div>

					{#if scored}
						{@render openLine(attribute, "p", "open-pts")}
					{/if}

					{#if attribute.sources.length > 0}
						<p class="filled-by">
							{m.ww_rating_panel_filled_by()}
							{#each attribute.sources as name (name)}
								{@const platform = platforms?.find((p) => p.name === name)}
								{@const page = safeHref(platform?.page)}
								{#if page}
									<a class="source" href={page} target="_blank" rel="noopener">{@render mark(platform?.mark)}{name}</a>
								{:else}
									<span class="source">{@render mark(platform?.mark)}{name}</span>
								{/if}
							{/each}
						</p>
					{/if}

					{#if ON_MAP.has(attribute.field) && attribute.filled > 0}
						<p class="note">{m.ww_rating_panel_on_map()}</p>
					{:else if attribute.withheld && attribute.filled > 0 && !drawsLand}
						<p class="note">{m.ww_rating_panel_withheld()}</p>
					{:else if showsValue}
						<dl class="value">
							<dt>{m.ww_rating_weeds_col_value()}</dt>
							<dd class={attribute.kind}>
								{#if href}
									<a {href} rel="noopener" target="_blank">{attribute.example}</a>
								{:else if attribute.kind === "names" && Array.isArray(attribute.example)}
									{#each attribute.example as s, k (k)}<span class="name">{s.name}{#if s.scientific}<small class="sci">{s.scientific}</small>{/if}</span>{/each}
								{:else}
									{attributeText(attribute)}
								{/if}
							</dd>
						</dl>
					{/if}

					{#if named && named.orgs.length > 0 && (orgList === "roles" || orgList === "orgs")}
						<dl class="named" data-list={orgList}>
							<dt>
								{orgList === "roles"
									? m.ww_rating_panel_who_does_what()
									: m.ww_rating_panel_n_organization({ count: fullCount(named.orgs.length + named.more.orgs), n: named.orgs.length + named.more.orgs })}
							</dt>
							<dd>
								<ul class="orgs">
									{#each named.orgs as o, k (k)}
										<li class="org">
											{@render org(o.name, o.whoKey)}
											{#each o.roles as r (r)}<span class="role">{r}</span>{:else}<span class="role miss">{m.ww_rating_panel_no_role()}</span>{/each}
										</li>
									{/each}
								</ul>
								{@render more(named.more.orgs)}
							</dd>
						</dl>
					{:else if named && named.orgs.length > 0 && (orgList === "website" || orgList === "treesAYear")}
						<dl class="named per" data-list={orgList}>
							{#each named.orgs as o, k (k)}
								{@const site = orgList === "website" && o.website !== null ? safeHref(o.website) : null}
								<div class="row">
									<dt>{@render org(o.name, o.whoKey)}</dt>
									<dd>
										{#if orgList === "website" && o.website !== null}
											{#if site}<a href={site} rel="noopener" target="_blank">{linkLabel(o.website)}</a>{:else}{o.website}{/if}
										{:else if orgList === "treesAYear" && o.treesAYear !== null}
											{m.ww_rating_panel_trees_a_year({ count: fullCount(o.treesAYear), n: o.treesAYear })}
										{:else}
											<span class="unpublished">{m.ww_rating_panel_not_published()}</span>
										{/if}
									</dd>
								</div>
							{/each}
						</dl>
						{@render more(named.more.orgs)}
					{:else if named && named.claims.length > 0 && claimValue}
						<dl class="named per" data-list="claims">
							{#each named.claims as c, k (k)}
								{@const shown = claimValue(c)}
								<div class="row">
									<dt>{@render org(c.org, c.whoKey)}</dt>
									<dd>
										{#if shown === null}<span class="unpublished">{m.ww_rating_panel_not_published()}</span>{:else}{shown}{/if}
									</dd>
								</div>
							{/each}
						</dl>
						{@render more(named.more.claims)}
					{/if}

					{#if drawsLand && lands}
						<div class="lands">
							{#if shown}
								{@const to = landHref(shown.where)}
								<figure class="land-hero">
									{#key shown}
										{#if shown.outline.length > 0}
											{#if to}
												<a class="land-shape" href={to} aria-label={m.ww_rating_panel_land_on_map({ name: shown.name })}>{@render shape(shown.outline, 316, 190, 1.75)}</a>
											{:else}
												<div class="land-shape">{@render shape(shown.outline, 316, 190, 1.75)}</div>
											{/if}
										{/if}
									{/key}
									<figcaption>
										<span class="land-name">{shown.name}</span>
										{#if shown.hectares !== null}<span class="land-ha">{m.ww_rating_panel_hectares({ count: formatCell(shown.hectares, "number") })}</span>{/if}
										{#if to}<a class="land-go" href={to}>{m.ww_rating_panel_see_on_map()}</a>{/if}
									</figcaption>
								</figure>
								{#if lands.shaped.length > 1}
									<ul class="land-thumbs">
										{#each lands.shaped as l, k (k)}
											<li>
												<button type="button" class="land-thumb" class:blank={l.outline.length === 0} aria-pressed={k === pick} aria-label={l.name} onclick={() => (pick = k)}>
													{@render shape(l.outline, 46, 30, 1.25)}
												</button>
											</li>
										{/each}
									</ul>
								{/if}
								{@render more(lands.more.shaped)}
							{/if}
							{#if lands.unshaped.length > 0}
								{@const names = lands.unshaped.join(", ")}
								<p class="land-none">
									{lands.more.unshaped > 0
										? m.ww_rating_panel_no_shape_more({ names, count: fullCount(lands.more.unshaped) })
										: m.ww_rating_panel_no_shape({ names, n: lands.unshaped.length })}
								</p>
							{/if}
						</div>
					{/if}
				</div>
			{/key}
		{:else}
			<p class="idle">{m.ww_rating_panel_idle()}</p>
		{/if}
	</div>
</aside>

<style>
	/* Where's marker box: a hand-cut quad, half see-through slate with its edge, cut here by clip-path. */
	.weeds-panel {
		position: relative;
		isolation: isolate;
		box-sizing: border-box;
		min-width: 0;
		min-height: 0;
		display: flex;
		flex-direction: column;
		font-family: var(--rt-font-web);
		color: var(--rtvr-on-dark);
	}

	.weeds-panel::before,
	.weeds-panel::after {
		content: "";
		position: absolute;
		inset: 0;
		z-index: -1;
		pointer-events: none;
		clip-path: polygon(0.3% 0.4%, 99.6% 0.7%, 99.4% 99.5%, 0.9% 99%);
	}

	.weeds-panel::before {
		background: color-mix(in srgb, #6270a4 50%, transparent);
	}

	.weeds-panel::after {
		box-shadow: inset 0 0 0 1.5px #6472a7;
	}

	.body {
		min-height: 0;
		overflow-y: auto;
		overscroll-behavior: contain;
		padding: 22px 20px 18px;
	}

	.swap {
		animation: swap 180ms ease-out;
	}

	@keyframes swap {
		from {
			opacity: 0;
			transform: translateY(4px);
		}
	}

	.eyebrow {
		margin: 0 0 6px;
		font-size: 11px;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: #cfd6ee;
	}

	.title {
		margin: 0;
		font-family: var(--rt-font-display);
		font-weight: normal;
		font-size: 1.35rem;
		line-height: 1.2;
		letter-spacing: 0.03em;
		color: #fad702;
		overflow-wrap: anywhere;
		text-wrap: balance;
	}

	.score {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 0 10px;
		margin: 10px 0 2px;
		font-family: var(--rt-font-display);
		color: #fad702;
	}

	.awarded {
		font-size: 2.4rem;
		line-height: 1;
		font-variant-numeric: tabular-nums;
	}

	/* As the marker box sets its score's /100: small and lighter on the number's baseline. */
	.available {
		font-size: 1.1rem;
		opacity: 0.75;
		font-variant-numeric: tabular-nums;
	}

	.unit {
		font-family: var(--rt-font-web);
		font-size: 13px;
		color: #cfd6ee;
	}

	.records {
		margin: 16px 0 4px;
	}

	.cells {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.cell {
		width: 22px;
		height: 22px;
		box-sizing: border-box;
		border: 1.5px solid color-mix(in srgb, #cfd6ee 55%, transparent);
		border-radius: 2px;
	}

	.cell.on {
		background: var(--color-gold-bar);
		border-color: var(--color-gold-shard);
	}

	/* Published but never shown: struck through with stripes, so it never reads as a value. */
	.cell.hid,
	.bar.hid .fill {
		background: repeating-linear-gradient(
			135deg,
			var(--color-gold-bar) 0 4px,
			color-mix(in srgb, var(--color-gold-bar) 45%, transparent) 4px 7px
		);
		border-color: var(--color-gold-shard);
	}

	.bar {
		display: block;
		height: 12px;
		box-sizing: border-box;
		border: 1.5px solid color-mix(in srgb, #cfd6ee 55%, transparent);
		border-radius: 2px;
		overflow: hidden;
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--color-gold-bar);
	}

	.caption {
		margin: 6px 0 0;
		font-size: 13px;
		color: #cfd6ee;
		font-variant-numeric: tabular-nums;
	}

	/* Plain, as a row of Where's marker box reads: only the figure is lit. */
	.open-pts {
		margin: 12px 0 0;
		font-size: 0.88rem;
		line-height: 1.4;
		color: #cfd6ee;
	}

	.open-pts b {
		color: #fad702;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
	}

	.filled-by {
		--mark-h: 10px;
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		margin: 10px 0 0;
		font-size: 13px;
		color: #cfd6ee;
	}

	.source {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		color: var(--rtvr-on-dark);
	}

	a.source {
		text-decoration: underline;
		text-underline-offset: 3px;
		text-decoration-color: color-mix(in srgb, var(--color-gold-bar) 70%, transparent);
	}

	a.source:hover {
		text-decoration-color: var(--rt-yellow);
	}

	.value {
		display: flex;
		gap: 0.6rem;
		margin: 16px 0 0;
		font-size: 0.88rem;
		line-height: 1.45;
	}

	.value dt {
		flex-shrink: 0;
		min-width: 4.5rem;
		color: #cfd6ee;
	}

	.value dd {
		margin: 0;
		min-width: 0;
		color: var(--rtvr-on-dark);
		overflow-wrap: anywhere;
	}

	.value dd.number,
	.value dd.money,
	.value dd.date {
		font-variant-numeric: tabular-nums;
	}

	.name {
		display: block;
	}

	.sci {
		margin-left: 0.3em;
		font-size: var(--rt-fs-meta);
		color: #cfd6ee;
	}

	a {
		color: #a7b4e8;
		text-decoration: underline;
		text-underline-offset: 2px;
	}

	a:hover,
	a:focus-visible {
		color: #fad702;
	}

	a:focus-visible {
		outline: 2px solid #fad702;
		outline-offset: 1px;
	}

	.named {
		margin: 16px 0 0;
		font-size: 0.88rem;
		line-height: 1.35;
	}

	.named > dt {
		margin-bottom: 6px;
		color: #cfd6ee;
	}

	.named dd {
		margin: 0;
		min-width: 0;
		color: var(--rtvr-on-dark);
		overflow-wrap: anywhere;
	}

	.orgs {
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.org + .org {
		margin-top: 0.35rem;
	}

	/* As Where's drawer lines an org up: the name, then its roles after it. */
	.role {
		display: inline-block;
		margin-left: 0.4em;
		padding: 0 6px;
		border-radius: 999px;
		font-size: 0.78em;
		line-height: 1.6;
		color: #000;
		background: #cfd6ee;
		white-space: nowrap;
	}

	.role.miss {
		color: #cfd6ee;
		background: transparent;
		border: 1px dashed #cfd6ee;
	}

	.per .row {
		display: flex;
		gap: 0.6rem;
		margin-bottom: 0.45rem;
	}

	.per .row dt {
		flex: 0 1 45%;
		min-width: 0;
		color: #cfd6ee;
		overflow-wrap: anywhere;
	}

	.per .row dd {
		flex: 1 1 0;
		font-variant-numeric: tabular-nums;
	}

	.unpublished {
		color: #cfd6ee;
		font-style: italic;
	}

	.more {
		margin: 6px 0 0;
		font-size: 12px;
		color: #cfd6ee;
	}

	/* The land's outline in Where's yellow, with no map beneath it. */
	.lands {
		margin: 16px 0 0;
	}

	.land-hero {
		margin: 0;
	}

	.land-shape {
		display: block;
		aspect-ratio: 5 / 3;
		border: 1px solid #6472a7;
		border-radius: 2px;
		background:
			radial-gradient(circle, color-mix(in srgb, #cfd6ee 26%, transparent) 0.9px, transparent 1.3px) 0 0 / 14px 14px,
			color-mix(in srgb, #000 24%, transparent);
	}

	.land-shape svg,
	.land-thumb svg {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}

	.land-line {
		fill: color-mix(in srgb, #fad702 16%, transparent);
		stroke: #fad702;
		stroke-linejoin: round;
		transition: fill 160ms ease-out;
	}

	.land-shape .land-line {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: draw 900ms cubic-bezier(0.4, 0, 0.2, 1) forwards;
	}

	a.land-shape:hover .land-line,
	a.land-shape:focus-visible .land-line,
	.land-thumb:hover .land-line {
		fill: color-mix(in srgb, #fad702 30%, transparent);
	}

	@keyframes draw {
		to {
			stroke-dashoffset: 0;
		}
	}

	.land-hero figcaption {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 10px;
		margin-top: 8px;
		font-size: 0.88rem;
		line-height: 1.35;
	}

	.land-name {
		min-width: 0;
		overflow-wrap: anywhere;
	}

	.land-ha {
		color: #cfd6ee;
		font-variant-numeric: tabular-nums;
	}

	.land-go {
		margin-left: auto;
		font-size: 0.82rem;
	}

	.land-thumbs {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
		margin: 12px 0 0;
		padding: 0;
		list-style: none;
	}

	.land-thumb {
		display: block;
		width: 58px;
		height: 42px;
		padding: 6px;
		border: 1px solid color-mix(in srgb, #cfd6ee 40%, transparent);
		border-radius: 2px;
		background: color-mix(in srgb, #000 24%, transparent);
		cursor: pointer;
	}

	.land-thumb.blank {
		border-style: dashed;
	}

	.land-thumb[aria-pressed="true"] {
		border-color: #fad702;
		box-shadow: inset 0 0 0 1px #fad702;
	}

	.land-thumb:focus-visible {
		outline: 2px solid #fad702;
		outline-offset: 1px;
	}

	.land-none {
		margin: 10px 0 0;
		font-size: 0.82rem;
		line-height: 1.4;
		color: #cfd6ee;
	}

	.note,
	.idle {
		margin: 14px 0 0;
		font-size: 12px;
		line-height: 1.45;
		color: #cfd6ee;
	}

	.idle {
		margin: 0;
		font-size: 13px;
	}

	@media (prefers-reduced-motion: reduce) {
		.swap {
			animation: none;
		}

		.land-shape .land-line {
			animation: none;
			stroke-dashoffset: 0;
		}

		.land-line {
			transition: none;
		}
	}

	.gist,
	.shut {
		display: none;
	}

	/* Above the table under 1024px: only the gist, one line each for the name and
	   score, the cells and the open points. A tap swaps the table for the rest. */
	@media (max-width: 1023px) {
		.gisted:not(.open) > .body {
			display: none;
		}

		.gisted .gist {
			flex: none;
			display: block;
			width: 100%;
			min-height: 44px;
			box-sizing: border-box;
			margin: 0;
			padding: 8px 14px 9px;
			background: none;
			border: none;
			color: inherit;
			font: inherit;
			text-align: left;
			cursor: pointer;
		}

		.gisted.open .gist {
			border-bottom: 1px solid #6472a7;
		}

		.gist:focus-visible {
			outline: 2px solid #fad702;
			outline-offset: -4px;
		}

		.gist-in {
			display: flex;
			flex-direction: column;
			gap: 5px;
		}

		.gist-head,
		.gist-mid {
			display: flex;
			align-items: center;
			justify-content: space-between;
			gap: 12px;
		}

		.gist-head {
			align-items: baseline;
		}

		.gist-title {
			min-width: 0;
			overflow: hidden;
			white-space: nowrap;
			text-overflow: ellipsis;
			font-family: var(--rt-font-display);
			font-size: 1.1rem;
			line-height: 1.2;
			letter-spacing: 0.03em;
			color: #fad702;
		}

		.gist-score {
			flex: none;
			font-family: var(--rt-font-display);
			font-size: 0.9rem;
			line-height: 1.2;
			color: color-mix(in srgb, #fad702 75%, transparent);
			font-variant-numeric: tabular-nums;
		}

		.gist-score b {
			font-weight: normal;
			font-size: 1.3rem;
			color: #fad702;
		}

		.ticks {
			display: flex;
			gap: 3px;
		}

		.tick {
			flex: none;
			width: 10px;
			height: 10px;
			box-sizing: border-box;
			border: 1px solid color-mix(in srgb, #cfd6ee 55%, transparent);
			border-radius: 2px;
		}

		.tick.on {
			background: var(--color-gold-bar);
			border-color: var(--color-gold-shard);
		}

		.tick.hid {
			background: repeating-linear-gradient(
				135deg,
				var(--color-gold-bar) 0 3px,
				color-mix(in srgb, var(--color-gold-bar) 45%, transparent) 3px 5px
			);
			border-color: var(--color-gold-shard);
		}

		.gist .bar {
			flex: 1 1 auto;
			height: 8px;
		}

		.gist-more {
			flex: none;
			display: inline-flex;
			align-items: center;
			gap: 6px;
			margin-left: auto;
			font-size: 12px;
			line-height: 1.25;
			color: #a7b4e8;
		}

		.gist-more svg {
			width: 11px;
			height: 7px;
			fill: none;
			stroke: #fad702;
			stroke-width: 1.6;
			stroke-linecap: round;
			stroke-linejoin: round;
			transition: transform 160ms ease-out;
		}

		.open .gist-more svg {
			transform: rotate(180deg);
		}

		.open .gist-more-words {
			display: none;
		}

		.gist:hover .gist-more {
			color: #fad702;
		}

		.gist-open {
			overflow: hidden;
			white-space: nowrap;
			text-overflow: ellipsis;
			font-size: 12px;
			line-height: 1.35;
			color: #cfd6ee;
		}

		/* Opened, the line reads whole: the body below leaves it to the gist. */
		.open .gist-open {
			white-space: normal;
		}

		.gist-open b {
			color: #fad702;
			font-weight: 500;
			font-variant-numeric: tabular-nums;
		}

		.gisted.open .shut {
			display: inline-flex;
			align-items: center;
			gap: 8px;
			min-height: 40px;
			margin: -6px 0 6px;
			padding: 0;
			background: none;
			border: none;
			color: #a7b4e8;
			font: inherit;
			font-size: 0.88rem;
			cursor: pointer;
		}

		.shut svg {
			width: 7px;
			height: 11px;
			fill: none;
			stroke: currentColor;
			stroke-width: 1.6;
			stroke-linecap: round;
			stroke-linejoin: round;
		}

		.shut:hover,
		.shut:focus-visible {
			color: #fad702;
		}

		.shut:focus-visible {
			outline: 2px solid #fad702;
			outline-offset: 2px;
		}

		/* The gist above already says these. */
		.gisted .body .head,
		.gisted .body .records > .cells,
		.gisted .body .records > .bar,
		.gisted .body .open-pts {
			display: none;
		}

		.body {
			padding: 14px 14px 14px;
		}

		.records {
			margin: 6px 0 0;
		}

		.caption {
			margin-top: 0;
		}

		.value {
			margin-top: 10px;
		}

		.lands {
			margin-top: 10px;
		}

		.land-shape {
			aspect-ratio: 5 / 2;
		}

		.land-thumb {
			width: 48px;
			height: 34px;
			padding: 4px;
		}
	}
</style>
