<script lang="ts">
// What an open layer holds under its rows, each drawn as the side panel drew
// it: the land Sites mapped, an org's projects, who does what and the claims.
import { m } from "$parent/src/lib/paraglide/messages";
import { localizeHref } from "$parent/src/lib/paraglide/runtime";
import WeedsCount from "./WeedsCount.svelte";
import WeedsProjects from "./WeedsProjects.svelte";
import { formatCell, formatWeedsDate, fullCount, linkLabel } from "./weedsFormat";
import { safeHref } from "./safeHref";
import { shapeOf } from "./weedsLayers";
import type { WeedsAttributes, WeedsRow } from "../whoWhatTypes";

type Claim = NonNullable<WeedsAttributes["named"]>["claims"][number];

let {
	answer,
	rows = undefined,
	whoOrg = undefined,
	whereLand = undefined,
	onopenproject = undefined,
}: {
	answer: WeedsAttributes;
	/** The Projects answer's rows after the bar and the pressed platform have narrowed them. */
	rows?: WeedsRow[];
	/** The host's org rating page; absent, org names are plain text. */
	whoOrg?: (key: string) => string;
	/** The host's land page on Where; absent, lands are not linked. */
	whereLand?: (segment: string) => string;
	/** An org's Projects row picked; absent, the names are plain text. */
	onopenproject?: (projectKey: string, name?: string) => void;
} = $props();

const lands = $derived(answer.lands);
const list = $derived(answer.projects);
const rest = $derived(list ? list.total - list.rows.length : 0);
const named = $derived(answer.named);
const landHref = (where: string | null) => (where !== null && whereLand ? localizeHref(whereLand(where)) : null);
const orgHref = (whoKey: string | null) => (whoKey && whoOrg ? localizeHref(whoOrg(whoKey)) : null);

const claimLine = (c: Claim) =>
	[
		c.trees === null ? null : m.ww_rating_panel_trees({ count: fullCount(c.trees), n: c.trees }),
		c.hectares === null ? null : m.ww_rating_panel_hectares({ count: fullCount(c.hectares) }),
		c.sites === null ? null : m.ww_rating_panel_sites({ count: fullCount(c.sites), n: c.sites }),
		c.on === null ? null : formatWeedsDate(c.on),
	]
		.filter((part) => part !== null)
		.join(" · ");

const open = $derived(
	onopenproject
		? {
				column: "projectName",
				on: (row: WeedsRow) => {
					const key = row.projectKey;
					if (typeof key === "string") onopenproject(key, typeof row.projectName === "string" ? row.projectName : undefined);
				},
			}
		: undefined,
);
</script>

{#snippet org(name: string, whoKey: string | null)}
	{@const to = orgHref(whoKey)}
	{#if to}<a class="org-name" href={to}>{name}</a>{:else}<span class="org-name">{name}</span>{/if}
{/snippet}

{#snippet more(count: number)}
	{#if count > 0}<p class="more">{m.ww_rating_panel_more({ count: fullCount(count) })}</p>{/if}
{/snippet}

{#if lands && (lands.shaped.length > 0 || lands.unshaped.length > 0)}
	<div class="extra">
		<h3>{m.ww_rating_weeds_lands()}</h3>
		{#if lands.shaped.length > 0}
			<div class="lands">
				{#each lands.shaped as land, k (k)}
					{@const to = landHref(land.where)}
					{@const s = land.outline.length > 0 ? shapeOf(land.outline) : null}
					<figure class="land">
						{#if s}
							{#if to}
								<a class="shape" href={to} aria-label={m.ww_rating_panel_land_on_map({ name: land.name })}>
									<svg viewBox={s.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d={s.d} /></svg>
								</a>
							{:else}
								<div class="shape"><svg viewBox={s.viewBox} preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d={s.d} /></svg></div>
							{/if}
						{/if}
						<figcaption>
							<b>{land.name}</b>
							{#if land.hectares !== null}<span>{m.ww_rating_panel_hectares({ count: formatCell(land.hectares, "number") })}</span>{/if}
						</figcaption>
					</figure>
				{/each}
			</div>
			{@render more(lands.more.shaped)}
		{/if}
		{#if lands.unshaped.length > 0}
			{@const names = lands.unshaped.join(", ")}
			<p class="more">
				{lands.more.unshaped > 0
					? m.ww_rating_panel_no_shape_more({ names, count: fullCount(lands.more.unshaped) })
					: m.ww_rating_panel_no_shape({ names, n: lands.unshaped.length })}
			</p>
		{/if}
	</div>
{/if}

{#if list && list.rows.length > 0 && rows}
	<div class="extra">
		<h3>{m.ww_rating_weeds_its_projects()}</h3>
		<WeedsProjects columns={list.columns} {rows} filled={list.filled} {open} />
		<p class="count" aria-live="polite">
			{#if rows.length !== list.rows.length}
				<WeedsCount
					count={rows.length}
					text={rest > 0
						? m.ww_rating_weeds_rows_filtered_more({ shown: rows.length, total: list.rows.length, more: fullCount(rest) })
						: m.ww_rating_weeds_rows_filtered({ shown: rows.length, total: list.rows.length })}
				/>
			{:else if rest > 0}
				<WeedsCount count={list.rows.length} text={m.ww_rating_weeds_rows_capped({ count: list.rows.length, more: fullCount(rest) })} />
			{:else}
				<WeedsCount count={list.rows.length} text={m.ww_rating_weeds_rows({ count: list.rows.length })} />
			{/if}
		</p>
	</div>
{/if}

{#if named && named.orgs.length > 0}
	<div class="extra">
		<h3>{m.ww_rating_panel_who_does_what()}</h3>
		<ul class="list">
			{#each named.orgs as o, k (k)}
				<li>
					{@render org(o.name, o.whoKey)}
					<span>
						{#each o.roles as r, j (r)}{j ? ", " : ""}{r}{:else}{m.ww_rating_panel_no_role()}{/each}
						{#if o.website !== null}
							{@const site = safeHref(o.website)}
							·
							{#if site}<a href={site} rel="noopener" target="_blank">{linkLabel(o.website)}</a>{:else}{o.website}{/if}
						{/if}
					</span>
				</li>
			{/each}
		</ul>
		{@render more(named.more.orgs)}
	</div>
{/if}

{#if named && named.claims.length > 0}
	<div class="extra">
		<h3>{m.ww_rating_weeds_its_claims()}</h3>
		<ul class="list">
			{#each named.claims as c, k (k)}
				<li>{@render org(c.org, c.whoKey)}<span>{claimLine(c)}</span></li>
			{/each}
		</ul>
		{@render more(named.more.claims)}
	</div>
{/if}

<style>
	.extra {
		margin-top: 18px;
		padding-top: 14px;
		border-top: 1px solid color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
		font-family: var(--rt-font-web);
		color: var(--rtvr-on-dark);
	}

	h3 {
		margin: 0 0 10px;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-gold-bar);
	}

	.lands {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
		gap: 12px;
	}

	.land {
		margin: 0;
		padding: 10px;
		border: 1px solid color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
		background: color-mix(in srgb, var(--rtvr-ink) 70%, transparent);
	}

	.shape {
		display: block;
	}

	.shape svg {
		display: block;
		width: 100%;
		height: 96px;
	}

	.shape path {
		fill: color-mix(in srgb, var(--color-gold-shard) 14%, transparent);
		stroke: var(--color-gold-shard);
		stroke-width: 2;
		vector-effect: non-scaling-stroke;
		stroke-linejoin: round;
	}

	.shape:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 2px;
	}

	figcaption {
		margin-top: 8px;
		font-size: 13px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
		overflow-wrap: anywhere;
	}

	figcaption b {
		display: block;
		font-weight: 500;
		font-size: 15px;
		color: var(--rtvr-on-dark);
	}

	.list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 8px;
	}

	.list li {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 4px 16px;
		font-size: 15px;
	}

	.list li > span {
		font-size: 14px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
	}

	.org-name {
		font-weight: 500;
	}

	a {
		color: var(--rtvr-on-dark);
		text-decoration: underline;
		text-decoration-color: var(--color-gold-bar);
		text-underline-offset: 3px;
	}

	a:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 2px;
	}

	.more {
		margin: 8px 0 0;
		font-size: 13px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
	}

	.count {
		margin: 10px 0 0;
		--count-h: 22px;
	}
</style>
