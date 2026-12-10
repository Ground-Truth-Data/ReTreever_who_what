<script lang="ts">
// How the rating adds up, beside the reader's dig: a card at the window's left
// edge, or a strip along a phone's foot. Every figure is final from the first
// paint; only the line for the table in hand counts up, and the card takes its
// finished colour on the last table. Never a control.
import RatingNumber from "../rating/RatingNumber.svelte";
import GithubMark from "./GithubMark.svelte";
import {
	TABLE_LABELS,
	lineValue,
	placeLine,
	runningPoints,
	stackRows,
	tallyDone,
	tween,
	type AttributeCounts,
	type StackKey,
} from "./tallyMath";
import { fullCount, shortCount } from "./weedsFormat";
import { downloadSummary } from "../rating/summaryExport";
import type { ScoreTally } from "../whoWhatTypes";
import { m } from "$parent/src/lib/paraglide/messages";
import { getLocale } from "$parent/src/lib/paraglide/runtime";

let {
	tally,
	litIndex,
	visible,
	landed = true,
	traceHref = undefined,
	name = undefined,
	counts = null,
}: {
	tally: ScoreTally;
	litIndex: number;
	visible: boolean;
	/** False while the hero's number is still travelling into the card: its slot holds the hero's figure, unseen. */
	landed?: boolean;
	/** The page that walks this score down to its parts, linked once after the last table; absent, no link. */
	traceHref?: string;
	/** The record's name, for the printed and downloaded summary; absent, neither is offered. */
	name?: string;
	/** The attributes on offer and filled, once every weeds table has answered; null till then. */
	counts?: AttributeCounts | null;
} = $props();

const COUNT_MS = 750;
const SCORING_CODE = "https://github.com/Ground-Truth-Data/ReTreever_ratings";

// An org's score was not broken down when it averaged nothing.
const brokenDown = $derived(tally.kind === "project" || (tally.org?.projects ?? 0) > 0);
const rows = $derived(stackRows(tally, counts));
const place = $derived(placeLine(tally));
const done = $derived(brokenDown && tallyDone(tally, litIndex, landed));
const lit = $derived(tally.tables[litIndex] ?? tally.tables[0]);

// The lit line's count, 0–1; it restarts whenever another table lights.
let k = $state(1);
$effect(() => {
	void litIndex;
	if (!landed || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
		k = 1;
		return;
	}
	k = 0;
	const t0 = performance.now();
	let raf = 0;
	const tick = (now: number) => {
		const t = Math.min(1, (now - t0) / COUNT_MS);
		k = tween(0, 1, t);
		if (t < 1) raf = requestAnimationFrame(tick);
	};
	raf = requestAnimationFrame(tick);
	return () => cancelAnimationFrame(raf);
});

// The print sheet applies only while a tally is on the page.
let here = $state("");
$effect(() => {
	here = location.href;
	const root = document.documentElement;
	root.classList.add("rating-print");
	return () => root.classList.remove("rating-print");
});
const runDay = $derived(
	tally.scoredAt ? new Intl.DateTimeFormat(getLocale(), { dateStyle: "long" }).format(new Date(tally.scoredAt)) : null,
);
const claim = $derived(tally.kind === "org" ? tally.org?.claim : undefined);
const claimLine = $derived.by(() => {
	if (!claim) return null;
	const trees = fullCount(claim.trees);
	if (!claim.at) return m.ww_rating_tally_claim_undated({ trees });
	return m.ww_rating_tally_claim_stated({ trees, date: new Intl.DateTimeFormat(getLocale(), { dateStyle: "long" }).format(new Date(claim.at)) });
});
const csv = () => name && downloadSummary({ name, url: location.href, tally, counts });

const one = (n: number) => n.toFixed(1);
const bigText = $derived(one(tally.rating ?? tally.score ?? 0));
const headline = $derived(
	new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false }).format(
		Number(bigText),
	),
);
const LABELS: Record<StackKey, () => string> = {
	possible: m.ww_rating_tally_possible,
	filled: m.ww_rating_tally_filled,
	share: m.ww_rating_tally_share,
	claim: m.ww_rating_tally_step_claims,
	place: () => place?.among ?? m.ww_rating_tally_peers(),
	rating: m.ww_rating_tally_rating,
};
const pair = (a: number, b: number) => `${fullCount(a)} / ${fullCount(b)}`;
const litValue = $derived(lineValue(lit, k));

// The strip's two lines: the table in hand, then the whole walk on one line.
const stripLine = $derived(
	!brokenDown
		? m.ww_rating_tally_not_broken_down()
		: typeof litValue === "string"
			? `${TABLE_LABELS[lit.table]} –`
			: `${TABLE_LABELS[lit.table]} ${shortCount(litValue.awarded)} / ${shortCount(litValue.available)}`,
);
const walk = $derived.by(() => {
	const v = Object.fromEntries(rows.map((r) => [r.key, r.value])) as Record<StackKey, string>;
	const attributes = v.possible === "—" ? "—" : `${v.filled} / ${v.possible}`;
	// Each figure holds together, so the line breaks only after an arrow.
	return [attributes, v.share, v.claim, v.place, v.rating]
		.filter((x) => x !== "—")
		.map((x) => x.replaceAll(" ", "\u00a0"))
		.join("\u00a0→ ");
});

const status = $derived.by(() => {
	if (done && place) return m.ww_rating_tally_status_landed({ place: place.short, rating: one(tally.rating ?? 0) });
	const sums = runningPoints(tally, litIndex);
	return m.ww_rating_tally_status({
		table: TABLE_LABELS[lit.table],
		awarded: fullCount(lit.awarded),
		available: fullCount(lit.available),
		scored: fullCount(sums.scored),
		total: fullCount(sums.available),
	});
});
</script>

<p class="sr" role="status">{status}</p>

<aside class="tally corner" class:on={visible} class:waiting={!landed} class:done>
	<div class="face" aria-hidden="true">
		{#if name}<p class="print-head"><strong>{name}</strong>{#if runDay}{` · ${runDay}`}{/if}<br />{here}</p>{/if}
		<p class="caption">{m.ww_rating_tally_adds_up({ rating: headline })}</p>
		<div class="big"><RatingNumber text={bigText} outOf={100} /></div>
		<ol class="stack">
			{#each rows as row (row.key)}
				<li class={row.key}><span class="label">{LABELS[row.key]()}</span><span class="fig">{row.value}</span></li>
			{/each}
		</ol>
		{#if brokenDown}
			<ol class="ladder">
				{#each tally.tables as line, t (line.table)}
					{@const value = lineValue(line, t === litIndex ? k : 1)}
					<li class:lit={t === litIndex}>
						<span class="name">{TABLE_LABELS[line.table]}</span>
						<span class="bar">{#if typeof value !== "string"}<span class="fill" style:transform="scaleX({value.fill})"></span>{/if}</span>
						{#if typeof value === "string"}
							<span class="pts">{value}</span>
						{:else}
							<span class="pts" title={pair(line.awarded, line.available)}>{shortCount(value.awarded)} / {shortCount(value.available)}</span>
						{/if}
					</li>
				{/each}
			</ol>
		{:else}
			<p class="note">{m.ww_rating_tally_not_broken_down_long()}</p>
		{/if}
	</div>
	<div class="acts">
		{#if name}{@render exporter()}{/if}
		{@render code()}
	</div>
</aside>

<div class="tally strip" class:on={visible} class:waiting={!landed} class:done>
	<div class="face" aria-hidden="true">
		<span class="pct"><RatingNumber text={bigText} /></span>
		<span class="what">{stripLine}</span>
		<span class="walk">{walk}</span>
	</div>
	{#if name}{@render exporter()}{/if}
</div>

{#snippet code()}
	<a class="code" href={SCORING_CODE} target="_blank" rel="noopener noreferrer"><GithubMark />{m.ww_rating_scoring_code()}</a>
{/snippet}

{#snippet exporter()}
	<div class="export" role="group" aria-label={m.ww_rating_export_label()}>
		<button type="button" onclick={() => window.print()}>{m.ww_rating_export_print()}</button>
		<button type="button" onclick={csv}>{m.ww_rating_export_csv()}</button>
	</div>
{/snippet}

<div class="trace-end">
	{#if place}<p class="ranked">{place.ranked}</p>{/if}
	{#if claimLine}<p class="claim">{claimLine}</p>{:else if claim === null}<p class="claim">{m.ww_rating_tally_claim_none()}</p>{/if}
	<p class="links">
		{#if traceHref}<a href={traceHref}>{m.ww_rating_trace_link()}</a>{/if}
		{#if claim?.page}<a href={claim.page} target="_blank" rel="noopener noreferrer">{m.ww_rating_tally_claim_page()}</a>{/if}
		<span class="code-foot">{@render code()}</span>
	</p>
</div>

<style>
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: -1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	/* Above the weeds track, under the site's nav; fades both ways and is
	   never hit-testable, hidden outright once faded. */
	.tally {
		position: fixed;
		z-index: 20;
		pointer-events: none;
		font-family: var(--rt-font-web);
		color: var(--rt-cream-dim);
		font-variant-numeric: tabular-nums;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity 260ms ease,
			visibility 0s linear 260ms,
			border-color 500ms ease;
	}

	.tally.on {
		opacity: 1;
		visibility: visible;
		transition:
			opacity 260ms ease,
			visibility 0s,
			border-color 500ms ease;
	}

	/* Finished: the last table's line counts in, then the gold turns. */
	.tally.done {
		--tally-mark: var(--rt-sage);
	}

	.tally.on.done {
		transition:
			opacity 260ms ease,
			visibility 0s,
			border-color 500ms ease 750ms;
	}

	/* The page's sticker dress: ink, a gold edge, a slight tilt. The page sets its top under the pinned head. */
	.corner {
		--tally-mark: var(--color-gold-shard);
		display: none;
		left: clamp(20px, 2.4vw, 40px);
		top: var(--ledger-top, 25vh);
		width: 286px;
		max-height: calc(100vh - var(--ledger-top, 25vh) - 16px);
		box-sizing: border-box;
		flex-direction: column;
		gap: 12px;
		padding: 16px 18px 14px;
		background: var(--rtvr-ink);
		border: 2px solid var(--tally-mark);
		border-radius: 3px;
		box-shadow: 3px 5px 14px rgb(0 0 0 / 0.5);
		transform: rotate(-0.8deg);
		overflow: hidden;
	}

	.corner p {
		margin: 0;
	}

	/* The figures are drawn for the eye (the status line speaks them) and lay out as the card's own children. */
	.face {
		display: contents;
	}

	.caption {
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-gold-bar);
	}

	.big {
		--glyph-h: 58px;
		min-height: 58px;
		display: flex;
		align-items: flex-end;
	}

	/* Dim while the hero's number is on its way; its own slot stays empty till it lands. */
	.tally.corner.on.waiting {
		opacity: 0.25;
	}

	.corner.waiting .big {
		visibility: hidden;
	}

	/* The six figures, at the size of the "/100" beside the rating. */
	.stack {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 5px;
	}

	.stack li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 10px;
		min-width: 0;
	}

	.stack .label {
		min-width: 0;
		font-size: 13px;
		line-height: 1.2;
		color: var(--rtvr-on-dark);
	}

	.stack .fig {
		flex: 0 0 auto;
		font-size: 19px;
		font-weight: 700;
		line-height: 1.1;
		color: var(--tally-mark);
		transition: color 500ms ease;
	}

	.done .fig,
	.done .walk,
	.done .fill {
		transition-delay: 750ms;
	}

	.stack li.rating {
		margin-top: 2px;
		padding-top: 6px;
		border-top: 1px solid color-mix(in srgb, var(--tally-mark) 45%, transparent);
	}

	.ladder {
		list-style: none;
		margin: 0;
		padding: 10px 0 0;
		border-top: 1px solid color-mix(in srgb, var(--color-gold-bar) 30%, transparent);
		display: grid;
		gap: 3px;
		font-size: 12.5px;
	}

	.ladder li {
		display: grid;
		grid-template-columns: 6.6em minmax(0, 1fr) auto;
		align-items: center;
		gap: 6px;
		color: var(--rt-cream);
	}

	.ladder .name {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.ladder li.lit {
		color: var(--rtvr-on-dark);
		font-weight: 700;
	}

	.ladder li.lit .name::before {
		content: "";
		display: inline-block;
		width: 6px;
		height: 6px;
		margin: 0 5px 1px 0;
		border-radius: 50%;
		background: var(--color-gold-shard);
	}

	.bar {
		height: 5px;
		border-radius: 3px;
		background: color-mix(in srgb, var(--color-gold-shard) 18%, transparent);
		overflow: hidden;
	}

	.fill {
		display: block;
		height: 100%;
		background: var(--tally-mark);
		transform-origin: 0 50%;
		transition: background-color 500ms ease;
	}

	.pts {
		min-width: 4.6em;
		text-align: right;
		white-space: nowrap;
	}

	.note {
		font-size: 13px;
	}

	.print-head {
		display: none;
	}

	/* The card's one control: the summary to print or to keep as a CSV. The rest lets clicks through to the table. */
	.export {
		display: flex;
		gap: 8px;
		pointer-events: auto;
	}

	.acts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
	}

	.acts .export {
		gap: 6px;
	}

	/* The card's one link out: the scoring code, drawn as the buttons beside it. */
	.acts .code {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		min-height: 32px;
		padding: 4px 8px;
		border: 1px solid var(--color-gold-bar);
		border-radius: 3px;
		color: var(--color-gold-bar);
		font: 700 12px var(--rt-font-web);
		white-space: nowrap;
		text-decoration: none;
		pointer-events: auto;
	}

	.acts .code:hover {
		background: color-mix(in srgb, var(--color-gold-bar) 14%, transparent);
	}

	.acts .code:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 2px;
	}

	.acts .code :global(.mark) {
		height: 14px;
	}

	.code-foot {
		display: contents;
	}

	.export button {
		min-height: 32px;
		padding: 4px 12px;
		border: 1px solid var(--color-gold-bar);
		border-radius: 3px;
		background: transparent;
		color: var(--color-gold-bar);
		font: 700 12px var(--rt-font-web);
		letter-spacing: 0.04em;
		cursor: pointer;
	}

	.export button:hover {
		background: color-mix(in srgb, var(--color-gold-bar) 14%, transparent);
	}

	.export button:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 2px;
	}

	.strip .export {
		grid-column: 3;
		grid-row: 1;
		gap: 4px;
	}

	.strip .export button {
		min-height: 36px;
		padding: 4px 8px;
	}

	/* The phone strip: the rating, the table in hand, and the walk to the rating. */
	.strip {
		--tally-mark: var(--color-gold-shard);
		left: 0;
		right: 0;
		bottom: 0;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		grid-template-rows: auto auto;
		align-items: center;
		gap: 2px 12px;
		box-sizing: border-box;
		padding: 7px max(16px, env(safe-area-inset-right, 0px)) max(8px, env(safe-area-inset-bottom, 0px))
			max(16px, env(safe-area-inset-left, 0px));
		background: var(--rtvr-ink);
		border-top: 2px solid var(--tally-mark);
		font-size: 12.5px;
	}

	.pct {
		--glyph-h: 30px;
		grid-row: 1 / 3;
		filter: none;
	}

	/* Empty while the hero's number is on its way into it. */
	.strip.waiting .pct {
		visibility: hidden;
	}

	.what {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--rtvr-on-dark);
	}

	/* Under the buttons too, and on a second line when the walk is longer than the phone is wide. */
	.walk {
		grid-column: 2 / 4;
		min-width: 0;
		font-weight: 700;
		color: var(--tally-mark);
		transition: color 500ms ease;
	}

	/* The foot of the tally: what the number is ranked among, the way down to its parts, and the public scoring code. */
	.trace-end {
		position: relative;
		z-index: 6;
		display: grid;
		justify-items: center;
		gap: 12px;
		padding: 28px 16px 36px;
		font-family: var(--rt-font-web);
		text-align: center;
	}

	.trace-end p {
		margin: 0;
	}

	.ranked {
		color: var(--rtvr-on-dark);
		font-size: 16px;
		font-weight: 700;
	}

	.claim {
		color: var(--rt-cream-dim);
		font-size: 15px;
	}

	.links {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: center;
		gap: 12px 24px;
	}

	.links a {
		display: inline-flex;
		align-items: center;
		gap: 8px;
		color: var(--color-gold-bar);
		font-size: 16px;
		font-weight: 700;
		text-decoration: underline;
		text-decoration-color: color-mix(in srgb, var(--color-gold-bar) 55%, transparent);
		text-underline-offset: 3px;
	}

	.links a:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 3px;
	}

	@media (min-width: 1100px) {
		.corner {
			display: flex;
		}

		.strip,
		.code-foot {
			display: none;
		}
	}

	/* Printed, the page is the card alone: every branch that does not hold it
	   goes, and the ones that do lose their own box, so it lands at the top of
	   one sheet in its screen dress. */
	@media print {
		:global(html.rating-print body *:not(:has(.tally.corner)):not(.tally.corner):not(.tally.corner *)) {
			display: none !important;
		}

		:global(html.rating-print body *:has(.tally.corner)) {
			position: static !important;
			transform: none !important;
			min-height: 0 !important;
			height: auto !important;
			max-height: none !important;
			margin: 0 !important;
			padding: 0 !important;
			border: 0 !important;
			overflow: visible !important;
			background: none !important;
			box-shadow: none !important;
			filter: none !important;
		}

		:global(html.rating-print),
		:global(html.rating-print body) {
			background: none !important;
		}

		.tally.corner {
			display: flex;
			position: static;
			width: 100%;
			max-width: 120mm;
			max-height: none;
			margin: 0 auto;
			opacity: 1;
			visibility: visible;
			transform: none;
			box-shadow: none;
			print-color-adjust: exact;
			-webkit-print-color-adjust: exact;
			break-inside: avoid;
		}

		.print-head {
			display: block;
			font-size: 11px;
			line-height: 1.4;
			color: var(--rtvr-on-dark);
			overflow-wrap: anywhere;
		}

		.export,
		.acts .code,
		.strip,
		.trace-end {
			display: none;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.tally,
		.tally.on,
		.tally.on.done,
		.fig,
		.fill,
		.walk {
			transition: none;
		}
	}
</style>
