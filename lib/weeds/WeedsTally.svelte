<script lang="ts">
// How the rating adds up, beside the reader's dig: a card at the window's left
// edge, or a strip along a phone's foot. Every figure is final from the first
// paint; only the line for the table in hand counts up, and the card takes its
// finished colour on the last table. Its table blocks are the one control: each
// opens its layer.
import RatingNumber from "../rating/RatingNumber.svelte";
import { heroScore } from "../rating/heroScore";
import GithubMark from "./GithubMark.svelte";
import arrowGold from "$rig/assets/arrowIconGold.webp";
import {
	TABLE_LABELS,
	chainSteps,
	lineValue,
	placeLine,
	ruleLine,
	runningPoints,
	tableBlocks,
	tallyDone,
	tween,
	type AttributeCounts,
} from "./tallyMath";
import { formatShare, fullCount, shortCount } from "./weedsFormat";
import { downloadSummary } from "../rating/summaryExport";
import type { ScoreTally, WeedsTable } from "../whoWhatTypes";
import { m } from "$parent/src/lib/paraglide/messages";
import { getLocale } from "$parent/src/lib/paraglide/runtime";

let {
	tally,
	litIndex,
	visible,
	landed = true,
	rides = false,
	traceHref = undefined,
	name = undefined,
	counts = null,
	open,
	onpick,
}: {
	tally: ScoreTally;
	litIndex: number;
	visible: boolean;
	/** False while the hero's number is still travelling into the card: its slot holds the hero's figure, unseen. */
	landed?: boolean;
	/** The window is too short to hold the whole card: it scrolls with the page, never cut. */
	rides?: boolean;
	/** The page that walks this score down to its parts, linked once after the last table; absent, no link. */
	traceHref?: string;
	/** The record's name, for the printed and downloaded summary; absent, neither is offered. */
	name?: string;
	/** The attributes on offer and filled, once every weeds table has answered; null till then. Only the summary export reads it. */
	counts?: AttributeCounts | null;
	/** The layers now open, to say so on each block. */
	open: Partial<Record<WeedsTable, true>>;
	/** A block pressed: its layer opens and takes focus. */
	onpick: (table: WeedsTable) => void;
} = $props();

const COUNT_MS = 750;
const SCORING_CODE = "https://github.com/Ground-Truth-Data/ReTreever_ratings";

// An org's score was not broken down when it averaged nothing.
const brokenDown = $derived(tally.kind === "project" || (tally.org?.projects ?? 0) > 0);
const steps = $derived(chainSteps(tally));
const rule = $derived(ruleLine(tally));
const blocks = $derived(tableBlocks(tally.tables));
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
	if (claim.years) return m.ww_rating_tally_claim_years({ trees });
	if (!claim.at) return m.ww_rating_tally_claim_undated({ trees });
	return m.ww_rating_tally_claim_stated({ trees, date: new Intl.DateTimeFormat(getLocale(), { dateStyle: "long" }).format(new Date(claim.at)) });
});
const csv = () => name && downloadSummary({ name, url: location.href, tally, counts });

const one = (n: number) => n.toFixed(1);
const bigText = $derived(heroScore(tally.rating ?? tally.score ?? 0));
const litValue = $derived(lineValue(lit, k));

// The strip's two lines: the table in hand, then the whole walk on one line.
const stripLine = $derived(
	!brokenDown
		? m.ww_rating_tally_not_broken_down()
		: typeof litValue === "string"
			? `${TABLE_LABELS[lit.table]} –`
			: `${TABLE_LABELS[lit.table]} ${shortCount(litValue.awarded)} / ${shortCount(litValue.available)}`,
);
// Each figure holds together, so the line breaks only after an arrow.
const walk = $derived(
	steps
		.map((x) => (x.of ? `${x.value} ${m.ww_rating_tally_of({ total: x.of })}` : x.value).replaceAll(" ", "\u00a0"))
		.join("\u00a0→ "),
);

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

<aside class="tally corner" class:on={visible} class:waiting={!landed} class:done class:rides>
	<div class="face">
		{#if name}<p class="print-head" aria-hidden="true"><strong>{name}</strong>{#if runDay}{` · ${runDay}`}{/if}<br />{here}</p>{/if}
		<p class="caption" aria-hidden="true">{m.ww_rating_tally_adds_up({ rating: bigText })}</p>
		<div class="big" aria-hidden="true"><RatingNumber text={bigText} outOf={100} /></div>
		<ol class="chain" aria-hidden="true">
			{#each steps as step, i (step.key)}
				{#if i > 0}<li class="then" aria-hidden="true"><img src={arrowGold} alt="" /></li>{/if}
				{#if step.key === "rating" && step.sum && rule}
					<li class="rating sum">
						<span class="rule">{rule}</span>
						<span class="worked"><span class="parts">{step.sum.below} ÷ {step.sum.of}</span> <span class="n">= {step.sum.result}</span></span>
					</li>
				{:else}
					<li class={step.key}>
						<span class="what">{step.label}</span>
						<span class="n">{step.value}{#if step.of} <small>{m.ww_rating_tally_of({ total: step.of })}</small>{/if}</span>
					</li>
				{/if}
				{#if step.key === "points"}<li class="meaning">{m.ww_rating_tally_points_what()}</li>{/if}
			{/each}
		</ol>
		{#if runDay}<p class="run" aria-hidden="true">{m.ww_rating_tally_run({ date: runDay })}</p>{/if}
		{#if brokenDown}
			<div class="core-head" aria-hidden="true">
				<p class="eyebrow">{m.ww_rating_tally_where()}</p>
				{#if tally.pointsScored !== null && tally.pointsAvailable !== null}
					<p class="total">{m.ww_rating_tally_total({ earned: fullCount(tally.pointsScored), offered: fullCount(tally.pointsAvailable) })}</p>
				{/if}
			</div>
			<ol class="core">
				{#each blocks as block, t (block.line.table)}
					{@const value = lineValue(block.line, t === litIndex ? k : 1)}
					<li>
						<button
							type="button"
							class="seg"
							class:lit={t === litIndex}
							style:--h="{block.height}px"
							aria-expanded={!!open[block.line.table]}
							aria-controls="layer-{block.line.table}"
							onclick={() => onpick(block.line.table)}
						>
						<span class="plug">{#if typeof value !== "string"}<i style:width="{value.fill * 100}%"></i>{/if}</span>
						<span class="lab">
							<b>{TABLE_LABELS[block.line.table]}</b>
							{#if typeof value === "string"}
								<span class="num">{value}</span>
							{:else}
								<span class="num"><b class="pct">{formatShare(value.awarded, value.available)}</b> <small>{shortCount(value.awarded)} / {shortCount(value.available)}</small></span>
							{/if}
						</span>
						</button>
					</li>
				{/each}
			</ol>
			<p class="core-foot" aria-hidden="true">{m.ww_rating_tally_note()}</p>
		{:else}
			<p class="note" aria-hidden="true">{m.ww_rating_tally_not_broken_down_long()}</p>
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
	{#if claim?.years}
		<ul class="years">
			{#each claim.years as y (y.from + "-" + y.to)}
				<li>
					{m.ww_rating_tally_claim_year({ period: y.from === y.to ? String(y.from) : `${y.from}–${y.to}`, trees: fullCount(y.trees) })}
					{#if y.page}<a href={y.page} target="_blank" rel="noopener noreferrer">{m.ww_rating_tally_claim_page()}</a>{/if}
				</li>
			{/each}
		</ul>
	{/if}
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
		width: 304px;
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

	.corner.rides {
		position: absolute;
		max-height: none;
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

	/* The scorer's steps, an arrow between each. */
	.chain {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 2px;
	}

	.chain li {
		display: flex;
		justify-content: space-between;
		align-items: baseline;
		gap: 10px;
		min-width: 0;
	}

	.chain .what {
		min-width: 0;
		white-space: normal;
		overflow: visible;
		font-size: 13px;
		line-height: 1.2;
		color: var(--rtvr-on-dark);
	}

	.chain .n {
		flex: 0 0 auto;
		font-size: 19px;
		font-weight: 700;
		line-height: 1.1;
		color: var(--tally-mark);
		transition: color 500ms ease;
	}

	.chain .n small {
		margin-left: 0.3em;
		font-size: 12px;
		font-weight: 400;
		color: var(--rt-cream-dim);
	}

	.done .n,
	.done .walk,
	.done .plug i {
		transition-delay: 750ms;
	}

	/* Turning the art leaves its box 14px tall while it draws 24px, so the row holds the drawn height. */
	.chain li.then {
		display: flex;
		align-items: center;
		box-sizing: border-box;
		height: 34px;
		padding-top: 8px;
	}

	/* The art points left; turned, it points down the steps. */
	.chain .then img {
		height: 14px;
		width: auto;
		margin-left: 4px;
		opacity: 0.9;
		transform: rotate(-90deg);
	}

	.chain li.rating {
		margin-top: 2px;
		padding-top: 6px;
		border-top: 1px solid color-mix(in srgb, var(--tally-mark) 45%, transparent);
	}

	.chain li.meaning {
		display: block;
		font-size: 12px;
		line-height: 1.35;
		color: var(--rt-cream-dim);
	}

	.chain li.sum {
		display: grid;
		gap: 4px;
		justify-content: stretch;
	}

	.chain .rule {
		font-size: 14px;
		line-height: 1.35;
		font-weight: 700;
		color: var(--rtvr-on-dark);
	}

	.chain .worked {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		justify-content: space-between;
		gap: 4px 10px;
	}

	.chain .parts {
		font-size: 17px;
		color: var(--rtvr-on-dark);
	}

	.chain .worked .n {
		font-size: 26px;
	}

	.run {
		font-size: 12px;
		color: var(--rt-cream-dim);
	}

	.core-head {
		display: grid;
		gap: 2px;
		padding-top: 10px;
		border-top: 1px solid color-mix(in srgb, var(--color-gold-bar) 30%, transparent);
	}

	.eyebrow {
		font-size: 12px;
		font-weight: 700;
		letter-spacing: 0.12em;
		text-transform: uppercase;
		color: var(--color-gold-bar);
	}

	.total {
		font-size: 13px;
		color: var(--rt-cream-dim);
	}

	.core {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: 3px;
	}

	button.seg {
		width: 100%;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		text-align: left;
		cursor: pointer;
		pointer-events: auto;
		display: grid;
		grid-template-columns: 36px minmax(0, 1fr);
		align-items: center;
		gap: 10px;
		color: var(--rt-cream);
	}

	.plug {
		position: relative;
		height: var(--h);
		overflow: hidden;
		border: 1px solid var(--color-gold-bar);
		background: color-mix(in srgb, var(--color-gold-shard) 10%, transparent);
	}

	.plug i {
		position: absolute;
		inset: 0 auto 0 0;
		background: var(--tally-mark);
		transition: background-color 500ms ease;
	}

	.lab {
		display: flex;
		flex-wrap: wrap;
		justify-content: space-between;
		gap: 8px;
		min-width: 0;
		font-size: 13px;
		line-height: 1.15;
	}

	.lab b {
		font-weight: 500;
	}

	.lab .num {
		margin-left: auto;
		color: var(--rt-cream-dim);
		white-space: nowrap;
	}

	.lab .pct {
		color: var(--rt-cream);
		font-weight: 600;
	}

	.lab .num small {
		font-size: 11.5px;
		font-weight: 400;
	}

	button.seg:focus-visible {
		outline: 2px solid var(--rt-yellow);
		outline-offset: 2px;
	}

	.seg.lit {
		color: var(--rtvr-on-dark);
		font-weight: 700;
	}

	.seg.lit .plug {
		border-width: 2px;
		border-color: var(--color-gold-shard);
	}

	.core-foot {
		font-size: 12px;
		color: var(--rt-cream-dim);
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
		min-height: 44px;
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

	.years {
		display: grid;
		gap: 6px;
		margin: 0;
		padding: 0;
		list-style: none;
		color: var(--rt-cream-dim);
		font-size: 15px;
	}

	.years a {
		margin-left: 8px;
		color: var(--color-gold-bar);
		font-weight: 700;
		text-decoration: underline;
		text-underline-offset: 3px;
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
		.n,
		.plug i,
		.walk {
			transition: none;
		}
	}
</style>
