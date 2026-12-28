<script lang="ts">
// The weeds under the rating: seven soil layers stand down the page in the
// page's own flow, every attribute a cell, each layer opening in place to its
// rows. The tab strip and the dig line dock under the nav and follow the
// reader; the scroll never changes what is shown, only where the reader is.
import { tick, type Snippet } from "svelte";
import handUrl from "$gc/assets/hand_shovel_cursor.webp";
import WeedsBarArt from "../assets/svg/rating/Rating_page_weeds_search_bar.svg?raw";
import WeedsBarPhoneArt from "../assets/svg/rating/Rating_page_weeds_search_bar_phone.svg?raw";
import WeedsLayer from "./WeedsLayer.svelte";
import WeedsSources from "./WeedsSources.svelte";
import WeedsTabs from "./WeedsTabs.svelte";
import { filterAttributes, fullCount, suppliedBy } from "./weedsFormat";
import { attributeLabel } from "./columnLabels";
import { attributeCounts } from "./tallyMath";
import { layerAt, layerPart, readingLine, rowAtLine } from "./weedsScroll";
import { m } from "$parent/src/lib/paraglide/messages";
import { WEEDS_TABLES, type WeedsAttributes, type WeedsRow, type WeedsTable as WeedsTableName } from "../whoWhatTypes";

let {
	tab,
	href,
	head = undefined,
	onopenproject = undefined,
	onactive = undefined,
	onanswer = undefined,
	whoOrg = undefined,
	whereLand = undefined,
	opened = $bindable({}),
}: {
	tab: "orgs" | "projects";
	/** The host's URL for one table of this record. */
	href: (table: WeedsTableName) => string;
	/** Stands above the layers in the page's flow. */
	head?: Snippet;
	/** An org's Projects row picked; absent, the names are plain text. */
	onopenproject?: (projectKey: string, name?: string) => void;
	/** The lit layer's index, whenever it changes. */
	onactive?: (index: number) => void;
	/** Each table's answer, once, as it lands. */
	onanswer?: (table: WeedsTableName, answer: WeedsAttributes) => void;
	/** An org's rating page, for org links; absent, they are plain text. */
	whoOrg?: (key: string) => string;
	/** A land's page on Where, for land links; absent, they are plain text. */
	whereLand?: (segment: string) => string;
	/** The layers now open. */
	opened?: Partial<Record<WeedsTableName, true>>;
} = $props();

type Mark = { table: WeedsTableName; field: string };

let answers = $state<Partial<Record<WeedsTableName, WeedsAttributes>>>({});
let failed = $state<Partial<Record<WeedsTableName, true>>>({});
let inFlight = new Set<WeedsTableName>();
let query = $state("");
let source = $state<string | null>(null);
let missingOnly = $state(false);
let everOpened = $state(false);
// The layer at the reading line, and how far down it the line is.
let at = $state(0);
let part = $state(0);
// Until the reader first scrolls into the layers, the dig line tugs; never again in this page view.
let fresh = $state(true);
// The row at the reading line, and the row a cell click brought to it: that one holds until the reader scrolls on.
let litRow = $state<Mark | null>(null);
let picked = $state<Mark | null>(null);
let rootEl = $state<HTMLElement | null>(null);
let inputEl = $state<HTMLInputElement | null>(null);
let navEl = $state<HTMLElement | null>(null);
let navH = $state(0);
let leaving = false;

async function load(table: WeedsTableName) {
	if (answers[table] || inFlight.has(table)) return;
	inFlight.add(table);
	try {
		const res = await fetch(href(table));
		if (!res.ok) throw new Error(`${table}: ${res.status}`);
		const answer = (await res.json()) as WeedsAttributes;
		answers = { ...answers, [table]: answer };
		onanswer?.(table, answer);
		const { [table]: _gone, ...rest } = failed;
		failed = rest;
	} catch (cause) {
		// A fetch the browser cut short because the page is leaving is not a failure worth a line.
		if (!leaving) console.error("weeds: could not load", cause);
		failed = { ...failed, [table]: true };
	} finally {
		inFlight.delete(table);
	}
}

// All seven at once, once the hero has painted, like the dropdown lists.
$effect(() => {
	const start = () => {
		for (const table of WEEDS_TABLES) void load(table);
	};
	const idle = window.requestIdleCallback?.(start, { timeout: 2000 });
	const timer = idle === undefined ? setTimeout(start, 200) : undefined;
	const onLeave = () => {
		leaving = true;
	};
	window.addEventListener("pagehide", onLeave);
	return () => {
		window.removeEventListener("pagehide", onLeave);
		if (idle !== undefined) window.cancelIdleCallback?.(idle);
		if (timer) clearTimeout(timer);
	};
});

const counts = $derived(attributeCounts(answers));
const platforms = $derived.by(() => {
	const named = new Map<string, WeedsAttributes["platforms"][number]>();
	for (const t of WEEDS_TABLES) for (const p of answers[t] ? answers[t].platforms : []) named.set(p.name, p);
	return [...named.values()].sort((a, b) => a.name.localeCompare(b.name));
});
const everyAttribute = $derived(WEEDS_TABLES.flatMap((t) => (answers[t] ? answers[t].attributes : [])));

function shownIn(table: WeedsTableName) {
	const answer = answers[table];
	if (!answer) return [];
	const narrowed = filterAttributes(answer.attributes, attributeLabel, query);
	return missingOnly ? narrowed.filter((a) => a.filled === 0) : narrowed;
}

const filtering = $derived(query.trim() !== "");
const hits = $derived(WEEDS_TABLES.reduce((n, t) => n + shownIn(t).length, 0));
// A layer with nothing to show leaves while the bar is filtering; one still on its way stays.
const gone = (table: WeedsTableName) => filtering && !!answers[table] && shownIn(table).length === 0;
const found = $derived.by(() => {
	if (!filtering || !counts) return "";
	const query_ = query.trim();
	if (hits === 0) return m.ww_rating_weeds_found_none({ query: query_ });
	return m.ww_rating_weeds_found({ hits: fullCount(hits), count: fullCount(missingOnly ? counts.possible - counts.filled : counts.possible), query: query_ });
});
const anyOpen = $derived(Object.keys(opened).length > 0);

// The Projects answer's list, narrowed by the pressed platform.
const projectRows = $derived.by((): WeedsRow[] | undefined => {
	const answer = answers.projects;
	const list = answer?.projects;
	if (!answer || !list) return undefined;
	const id = source === null ? null : answer.platforms.find((p) => p.name === source)?.id;
	return suppliedBy(list.rows, id);
});

// Scrolling.
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const chrome = () => {
	const root = getComputedStyle(document.documentElement);
	const value = parseFloat(root.getPropertyValue("--host-chrome"));
	return Number.isFinite(value) ? value : 5 * parseFloat(root.fontSize);
};
// Where a docked layer's head lands: under the nav and the strip.
const dockTop = () => chrome() + navH;
const layerEl = (table: WeedsTableName) => rootEl?.querySelector<HTMLElement>(`#layer-${table}`) ?? null;
const headEl = (table: WeedsTableName) => layerEl(table)?.querySelector<HTMLElement>(".head") ?? null;
const rowEl = (mark: Mark) => layerEl(mark.table)?.querySelector<HTMLElement>(`tr[data-field="${CSS.escape(mark.field)}"]`) ?? null;

function goTo(el: HTMLElement, offset: number) {
	window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - offset, behavior: reduced() ? "instant" : "smooth" });
}

/** Resolves once the smooth scroll has landed, or after a moment when it stopped short. */
function settled(): Promise<void> {
	return new Promise((resolve) => {
		const done = () => {
			window.removeEventListener("scrollend", done);
			clearTimeout(giveUp);
			resolve();
		};
		const giveUp = setTimeout(done, 1500);
		window.addEventListener("scrollend", done, { once: true });
	});
}

function read() {
	const root = rootEl;
	if (!root || !navEl) return;
	const line = readingLine(navEl.getBoundingClientRect().bottom, window.scrollY, document.documentElement.scrollHeight, window.innerHeight);
	const standing = WEEDS_TABLES.filter((t) => !gone(t));
	const boxes = standing.map((t) => layerEl(t)?.getBoundingClientRect());
	if (boxes.length === 0 || boxes.some((b) => b === undefined)) return;
	const rects = boxes as DOMRect[];
	const nth = layerAt(
		rects.map((r) => r.top),
		line,
	);
	let index = WEEDS_TABLES.indexOf(standing[nth]);
	let along = layerPart(rects[nth].top, rects[nth].height, line);
	if (picked) {
		index = WEEDS_TABLES.indexOf(picked.table);
		along = 0.5;
	}
	at = index;
	part = along;
	if (index + along > 0.15) fresh = false;
	if (picked) {
		litRow = picked;
		return;
	}
	const table = WEEDS_TABLES[index];
	const rows = opened[table] ? [...(layerEl(table)?.querySelectorAll<HTMLElement>(".rows tbody tr") ?? [])] : [];
	const i = rowAtLine(
		rows.map((r) => r.getBoundingClientRect().bottom),
		line,
	);
	const field = i === -1 ? undefined : rows[i].dataset.field;
	litRow = field === undefined ? null : { table, field };
}

$effect(() => {
	if (!rootEl) return;
	let raf = 0;
	const onScroll = () => {
		if (!raf)
			raf = requestAnimationFrame(() => {
				raf = 0;
				read();
			});
	};
	// A row picked by a click stays lit until the reader scrolls on their own.
	const release = () => {
		picked = null;
		onScroll();
	};
	const onKey = (e: KeyboardEvent) => {
		if (e.key === "Escape" && query !== "") {
			e.preventDefault();
			clearFilter();
		}
		if (["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", " "].includes(e.key) && e.target === document.body) release();
	};
	read();
	window.addEventListener("scroll", onScroll, { passive: true });
	window.addEventListener("resize", onScroll);
	window.addEventListener("wheel", release, { passive: true });
	window.addEventListener("touchmove", release, { passive: true });
	window.addEventListener("keydown", onKey);
	// Opening a layer, a landing answer or a filter changes the page's height under the line.
	const seen = new ResizeObserver(onScroll);
	seen.observe(rootEl);
	return () => {
		window.removeEventListener("scroll", onScroll);
		window.removeEventListener("resize", onScroll);
		window.removeEventListener("wheel", release);
		window.removeEventListener("touchmove", release);
		window.removeEventListener("keydown", onKey);
		seen.disconnect();
		if (raf) cancelAnimationFrame(raf);
	};
});

$effect(() => {
	onactive?.(at);
});

// Layers.
async function toggle(table: WeedsTableName) {
	const wasOpen = !!opened[table];
	if (wasOpen) {
		const { [table]: _shut, ...rest } = opened;
		opened = rest;
	} else {
		opened = { ...opened, [table]: true };
		everOpened = true;
	}
	picked = null;
	await tick();
	headEl(table)?.focus({ preventScroll: true });
	const el = layerEl(table);
	// A closed layer whose head the strip now covers comes back into view.
	if (wasOpen && el && el.getBoundingClientRect().top < dockTop()) goTo(el, dockTop() + 10);
	read();
}

async function pick(table: WeedsTableName) {
	if (query && shownIn(table).length === 0) query = "";
	opened = { ...opened, [table]: true };
	everOpened = true;
	picked = null;
	await tick();
	const el = layerEl(table);
	if (el) goTo(el, dockTop() + 10);
	headEl(table)?.focus({ preventScroll: true });
	read();
}

async function pickCell(table: WeedsTableName, field: string) {
	opened = { ...opened, [table]: true };
	everOpened = true;
	picked = { table, field };
	await tick();
	const row = rowEl(picked);
	if (row) {
		// The row's middle lands on the reading line.
		goTo(row, dockTop() + 160 - row.offsetHeight / 2);
		row.focus({ preventScroll: true });
	}
	read();
}

/** The lesson's pick: resolves once the smooth scroll has landed, or given up. */
export async function lessonPick(table: WeedsTableName): Promise<void> {
	await pick(table);
	await settled();
}

export function litTable(): WeedsTableName {
	return WEEDS_TABLES[at];
}

/** The page y at which the section's head reaches the nav: where the ledger has landed and the layers begin to dock. */
export function stagePin(): number | null {
	return rootEl ? rootEl.getBoundingClientRect().top + window.scrollY - chrome() : null;
}

function clearFilter() {
	query = "";
	inputEl?.focus();
}

function closeAll() {
	opened = {};
	picked = null;
	void tick().then(() => {
		layerEl(WEEDS_TABLES.find((t) => !gone(t)) ?? WEEDS_TABLES[0])?.querySelector<HTMLElement>(".head")?.focus({ preventScroll: true });
		read();
	});
}

/** The bar's button and the skip link: the first layer that holds a match; focus goes with the scroll only for the link. */
function toFirstLayer(focus: boolean) {
	const first = WEEDS_TABLES.find((t) => !gone(t));
	const el = first ? layerEl(first) : null;
	if (!el || !first) return;
	goTo(el, dockTop() + 10);
	if (focus) headEl(first)?.focus({ preventScroll: true });
}

const progress = $derived(Math.min(WEEDS_TABLES.length - 1, at + part));
const missingCount = $derived(counts ? counts.possible - counts.filled : null);
</script>

<div class="weeds" bind:this={rootEl}>
	{#if head}
		<div class="weeds-head">{@render head()}</div>
	{/if}
	<div class="weeds-lean">
		<section class="weeds-stage" aria-label={m.ww_rating_weeds()} style:--dock-top="calc(var(--host-chrome, 5rem) + {navH}px)">
			<a
				class="skip"
				href="#weeds-layers"
				onclick={(e) => {
					e.preventDefault();
					toFirstLayer(true);
				}}>{m.ww_rating_weeds_skip()}</a
			>
			<nav class="nav" aria-label={m.ww_rating_weeds()} bind:this={navEl} bind:clientHeight={navH}>
				<WeedsTabs active={WEEDS_TABLES[at]} onselect={pick} {progress} {fresh} off={(t) => gone(t)} />
			</nav>

			<form
				class="weeds-bar"
				role="search"
				onsubmit={(e) => {
					e.preventDefault();
					toFirstLayer(false);
				}}
			>
				<div class="bar-art wide" aria-hidden="true">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html WeedsBarArt}
				</div>
				<div class="bar-art phone" aria-hidden="true">
					<!-- eslint-disable-next-line svelte/no-at-html-tags -->
					{@html WeedsBarPhoneArt}
				</div>
				<input
					type="search"
					class="bar-input"
					placeholder={m.ww_rating_weeds_filter_placeholder()}
					aria-label={m.ww_rating_weeds_filter_label()}
					bind:value={query}
					bind:this={inputEl}
				/>
				{#if query}
					<button type="button" class="bar-clear" aria-label={m.ww_rating_weeds_filter_clear()} onclick={clearFilter}>
						<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M2 2 8 8M8 2 2 8" /></svg>
					</button>
				{/if}
				<button type="submit" class="bar-submit" aria-label={m.ww_rating_weeds_filter_submit()}></button>
			</form>

			<div class="tools">
				<WeedsSources {platforms} attributes={everyAttribute} bind:pressed={source} />
				<ul class="key" aria-label={m.ww_rating_weeds_key_label()}>
					<li class="k-published"><i></i>{m.ww_rating_weeds_state_published()}</li>
					<li class="k-partial"><i></i>{m.ww_rating_weeds_state_partial()}</li>
					<li class="k-unearned"><i></i>{m.ww_rating_weeds_state_unearned()}</li>
					<li class="k-missing"><i></i>{m.ww_rating_weeds_state_missing()}</li>
				</ul>
				{#if counts && missingCount !== null}
					<div class="switch" role="group" aria-label={m.ww_rating_weeds_show_label()}>
						<button type="button" aria-pressed={!missingOnly} onclick={() => (missingOnly = false)}>{m.ww_rating_weeds_show_all({ count: counts.possible })}</button>
						<button type="button" aria-pressed={missingOnly} onclick={() => (missingOnly = true)}>{m.ww_rating_weeds_show_missing({ count: missingCount })}</button>
					</div>
				{/if}
			</div>

			<p class="sr" role="status">
				{found}
			</p>
			{#if (filtering && counts) || anyOpen}
				<div class="found">
					{#if filtering && counts}
						<span aria-hidden="true">{found}</span>
						<button type="button" class="linkish" data-do="clear" onclick={clearFilter}>{m.ww_rating_weeds_filter_reset()}</button>
					{/if}
					{#if anyOpen}
						<button type="button" class="linkish" data-do="shut" onclick={closeAll}>{m.ww_rating_weeds_close_all()}</button>
					{/if}
				</div>
			{/if}

			{#if !everOpened && !filtering}
				<p class="hint"><img src={handUrl} alt="" draggable="false" />{m.ww_rating_weeds_hint()}</p>
			{/if}

			<div class="layers" id="weeds-layers">
				{#each WEEDS_TABLES as table (table)}
					{@const shown = shownIn(table)}
					<WeedsLayer
						{table}
						answer={answers[table]}
						failed={!!failed[table]}
						{shown}
						open={!!opened[table]}
						lit={litRow?.table === table ? litRow.field : null}
						only={source}
						empty={missingOnly && !!answers[table] && shown.length === 0 && !filtering}
						withExtras={!missingOnly && !filtering}
						gone={gone(table)}
						rows={table === "projects" ? projectRows : undefined}
						ontoggle={() => void toggle(table)}
						oncell={(field) => void pickCell(table, field)}
						onretry={() => void load(table)}
						{whoOrg}
						{whereLand}
						onopenproject={tab === "orgs" && table === "projects" ? onopenproject : undefined}
					/>
				{/each}
			</div>
		</section>
	</div>
</div>

<style>
	.weeds {
		--stage-top: var(--host-chrome, 5rem);
		position: relative;
		z-index: 6;
		width: 100%;
	}

	/* The page sets --stage-room when a tally stands beside the layers: they
	   give it the column and lean only half that way, so they still read as
	   the page's centre under the head. */
	.weeds-lean {
		box-sizing: border-box;
		padding-right: var(--stage-room, 0px);
		padding-left: calc(var(--stage-room, 0px) / 2);
	}

	.weeds-stage {
		--card-max: 1180px;
		--tab-h: clamp(44px, 3.4vw, 56px);
		width: 100%;
		max-width: var(--card-max);
		margin: 0 auto;
		padding: 0 clamp(16px, 3vw, 40px) clamp(32px, 5vh, 72px);
		box-sizing: border-box;
		display: flex;
		flex-direction: column;
		gap: 14px;
		font-family: var(--rt-font-web);
		color: var(--rtvr-on-dark);
	}

	.weeds-stage > :global(*) {
		min-width: 0;
	}

	/* Docked flush under the site's nav. Opaque, and its floor reaches a pixel past its foot, so a layer scrolling under it
	   never shows through a fractional seam. */
	.nav {
		position: sticky;
		top: var(--stage-top);
		z-index: 5;
		margin: 0 calc(clamp(16px, 3vw, 40px) * -1);
		padding: 8px clamp(16px, 3vw, 40px) 6px;
		background: var(--rtvr-ink);
		box-shadow: 0 1px 0 var(--rtvr-ink);
	}

	.tools {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 10px 18px;
	}

	.tools > :global(.sources) {
		margin: 0;
	}

	.key {
		display: flex;
		flex-wrap: wrap;
		gap: 6px 14px;
		margin: 0;
		padding: 0;
		list-style: none;
		font-size: 13px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
	}

	.key li {
		display: inline-flex;
		align-items: center;
		gap: 6px;
	}

	.key i {
		width: 14px;
		height: 14px;
		box-sizing: border-box;
		border: 1px solid var(--color-gold-shard);
		background: var(--color-gold-shard);
	}

	.key .k-partial i {
		background: linear-gradient(90deg, color-mix(in srgb, var(--color-gold-shard) 50%, transparent) 50%, transparent 50%);
	}

	.key .k-unearned i {
		background: transparent;
		border: 1px dashed var(--color-gold-shard);
	}

	.key .k-missing i {
		background: transparent;
		border: 1px dashed color-mix(in srgb, var(--rtvr-on-dark) 62%, transparent);
	}

	.switch {
		display: inline-flex;
		border: 1px solid var(--color-gold-bar);
		border-radius: 3px;
		background: color-mix(in srgb, #000 88%, transparent);
	}

	.switch button {
		padding: 8px 14px;
		border: 0;
		background: none;
		color: var(--rtvr-on-dark);
		font: 14px var(--rt-font-web);
		cursor: pointer;
	}

	.switch button[aria-pressed="true"] {
		background: var(--color-gold-shard);
		color: var(--rtvr-ink);
		font-weight: 600;
	}

	.switch button:focus-visible {
		outline: 2px solid var(--rtvr-on-dark);
		outline-offset: -2px;
	}

	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		margin: 0;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.found {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 14px;
		padding: 8px 12px;
		background: color-mix(in srgb, #000 88%, transparent);
		border: 1px solid color-mix(in srgb, var(--rtvr-on-dark) 16%, transparent);
		border-radius: 2px;
		font-size: 14px;
		color: color-mix(in srgb, var(--rtvr-on-dark) 66%, transparent);
	}

	.linkish {
		padding: 4px 0;
		border: 0;
		background: none;
		color: var(--color-gold-bar);
		font: 14px var(--rt-font-web);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.linkish:focus-visible {
		outline: 2px solid var(--rtvr-on-dark);
		outline-offset: 2px;
	}

	.hint {
		display: flex;
		align-items: center;
		gap: 10px;
		margin: -2px 0 0 6px;
		font-size: 14px;
		color: var(--rtvr-on-dark);
	}

	.hint img {
		height: 52px;
		width: auto;
	}

	/* Off the page until a keyboard reaches it, then docked under the nav. */
	.skip {
		position: fixed;
		left: 16px;
		top: -80px;
		z-index: 30;
		display: inline-flex;
		align-items: center;
		min-height: 44px;
		padding: 0 14px;
		border-radius: 3px;
		background: var(--color-gold-shard);
		color: var(--rtvr-ink);
		font: 600 14px var(--rt-font-web);
	}

	.skip:focus {
		top: calc(var(--host-chrome, 5rem) + 8px);
	}

	.layers {
		display: grid;
		gap: 14px;
		min-width: 0;
	}

	@media (max-width: 980px) {
		.switch button,
		.linkish {
			min-height: 44px;
		}

		.linkish {
			display: inline-flex;
			align-items: center;
		}
	}

	/* Under 1100px the tally is a strip fixed at the screen's foot (WeedsTally's own breakpoint); the last layer ends above it. */
	@media (max-width: 1099px) {
		.weeds {
			box-sizing: border-box;
			padding-bottom: calc(108px + max(8px, env(safe-area-inset-bottom, 0px)));
		}
	}

	/* The bar's art is 685.4 × 49.1; the input and the button sit on its two panels. */
	/* Never shrinks for a long table; the table scrolls instead. */
	.weeds-bar {
		container-type: inline-size;
		position: relative;
		flex: none;
		width: 100%;
		aspect-ratio: 685.4 / 49.1;
		min-height: 44px;
		margin: 0;
	}

	.bar-art {
		position: absolute;
		inset: 0;
	}

	.bar-art.phone {
		display: none;
	}

	.bar-art > :global(svg) {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
		filter:
			drop-shadow(1px 2px 2px rgb(12 8 1 / 0.7))
			drop-shadow(4px 7px 8px rgb(12 8 1 / 0.55));
	}

	.bar-input {
		position: absolute;
		left: 7.5%;
		top: 16%;
		width: 68%;
		height: 68%;
		min-width: 0;
		padding: 0 28px 0 0;
		margin: 0;
		background: transparent;
		border: none;
		outline: none;
		color: var(--rtvr-on-dark);
		font-family: inherit;
		font-size: clamp(16px, 1.4vw, 18px);
		caret-color: var(--color-gold-bar);
		-webkit-appearance: none;
		appearance: none;
	}

	.bar-input::placeholder {
		color: #8d93a6;
	}

	.bar-input::-webkit-search-decoration,
	.bar-input::-webkit-search-cancel-button {
		-webkit-appearance: none;
		appearance: none;
	}

	.bar-input:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 2px;
	}

	.bar-clear {
		position: absolute;
		left: 72%;
		top: 20%;
		width: 24px;
		height: 60%;
		padding: 0;
		display: grid;
		place-items: center;
		background: none;
		border: none;
		cursor: pointer;
		color: #8d93a6;
	}

	.bar-clear svg {
		width: 10px;
		height: 10px;
		overflow: visible;
		fill: none;
		stroke: currentColor;
		stroke-width: 1.6;
		stroke-linecap: round;
	}

	.bar-clear:hover,
	.bar-clear:focus-visible {
		color: var(--color-gold-shard);
	}

	.bar-submit {
		position: absolute;
		left: 77.5%;
		top: 8%;
		width: 21%;
		height: 84%;
		padding: 0;
		background: transparent;
		border: none;
		border-radius: 3px;
		cursor: pointer;
	}

	.bar-submit:hover {
		background: rgb(245 161 25 / 0.2);
	}

	.bar-submit:focus-visible {
		outline: 2px solid var(--color-gold-bar);
		outline-offset: 1px;
	}

	/* Under 980px the transparent controls take the bar's full height, never under 44px;
	   the clear takes the input's right padding. */
	@media (max-width: 980px) {
		.bar-input,
		.bar-submit {
			top: 0;
			height: 100%;
		}

		.bar-input {
			padding-right: 44px;
		}

		.bar-clear {
			left: calc(75.5% - 44px);
			top: 0;
			width: 44px;
			height: 100%;
		}
	}

	/* Below 614px the wide art's own aspect would fall under the bar's 44px
	   floor. The phone art is drawn in px for exactly that height: its slanted
	   end is 44px of the left, its button the last 80px. */
	@container (max-width: 614px) {
		.bar-art.wide {
			display: none;
		}

		.bar-art.phone {
			display: block;
		}

		.bar-input {
			left: 44px;
			width: calc(100% - 124px);
		}

		.bar-clear {
			left: auto;
			right: 80px;
		}

		.bar-submit {
			left: auto;
			right: 0;
			width: 80px;
		}
	}
</style>
