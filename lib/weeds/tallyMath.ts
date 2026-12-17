// The tally's arithmetic: the stack of figures from the attributes on offer to
// the rating, each table's line, the count's easing, and each figure's words.
// Pure, so the card and the phone strip draw one truth.
import { WEEDS_TABLES, type ScoreTally, type TallyLine, type WeedsAttributes, type WeedsTable } from "../whoWhatTypes";
import { fullCount } from "./weedsFormat";
import { m } from "$parent/src/lib/paraglide/messages";
import { getLocale } from "$parent/src/lib/paraglide/runtime";

export const LAST_TABLE = WEEDS_TABLES.length - 1;

export type Sums = { scored: number; available: number; pct: number | null };

/** Points through the tab at `index` inclusive; `pct` is 0–100 to one decimal, null with nothing on offer yet. */
export function sumsThrough(tables: TallyLine[], index: number): Sums {
	let scored = 0;
	let available = 0;
	for (const t of tables.slice(0, index + 1)) {
		scored += t.awarded;
		available += t.available;
	}
	return { scored, available, pct: available > 0 ? Math.round((scored / available) * 1000) / 10 : null };
}

/** What the screen reader hears as `index` lights: the running points, the stored totals on the last tab (some points fall outside the seven tables). */
export function runningPoints(tally: ScoreTally, index: number): { scored: number; available: number } {
	const sums = sumsThrough(tally.tables, index);
	if (index < LAST_TABLE) return sums;
	return { scored: tally.pointsScored ?? sums.scored, available: tally.pointsAvailable ?? sums.available };
}

/** Attributes the method offers the record and how many its records fill. */
export type AttributeCounts = { possible: number; filled: number };

/**
 * The counts summed over the seven weeds answers the page loads, each worked
 * out on the server; null until every table has answered, so a figure is never
 * shown part-counted.
 */
export function attributeCounts(answers: Partial<Record<WeedsTable, WeedsAttributes>>): AttributeCounts | null {
	let possible = 0;
	let filled = 0;
	for (const table of WEEDS_TABLES) {
		const answer = answers[table];
		if (!answer) return null;
		possible += answer.attributes.length;
		filled += answer.attributes.filter((a) => a.filled > 0).length;
	}
	return { possible, filled };
}

export type ChainKey = "points" | "score" | "claim" | "place" | "rating";
/** `sum` is the rating step's worked division: those at or below, out of the group, and what it comes to. */
export type ChainStep = { key: ChainKey; label: string; value: string; of?: string; sum?: { below: string; of: string; result: string } };

/** How many of the group score the same or lower: everyone but those ranked above. */
export const atOrBelow = (place: { rank: number; of: number }) => place.of - place.rank + 1;

// The reader's decimal mark: "85,7" in French.
const decimal = (n: number, digits: number) =>
	new Intl.NumberFormat(getLocale(), { minimumFractionDigits: digits, maximumFractionDigits: digits, useGrouping: false }).format(n);
const percent = (n: number, digits = 1) =>
	new Intl.NumberFormat(getLocale(), { style: "percent", minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n / 100);
const ratioText = (r: number) => (r >= 1 ? "1" : decimal(r, 2));

/** An org's disclosure step as a multiplier: only a reviewed claim the scorer counted has one. */
export function claimFactor(tally: ScoreTally): string | null {
	const org = tally.kind === "org" ? tally.org : undefined;
	return org?.reviewed && org.ratio !== null ? `× ${ratioText(org.ratio)}` : null;
}

/**
 * The scorer's steps, top to bottom: points earned of offered, the score before
 * any disclosure step (an org's is the mean of its projects), the disclosure
 * ratio when a claim was counted, the place among peers, the rating. Every
 * figure is the answer's own; a step whose figure the answer lacks is left out.
 */
export function chainSteps(tally: ScoreTally): ChainStep[] {
	const score = tally.kind === "org" ? (tally.org?.mean ?? null) : tally.score;
	const claim = claimFactor(tally);
	const place = tally.place;
	const steps: (ChainStep | null)[] = [
		tally.pointsScored !== null && tally.pointsAvailable !== null
			? { key: "points", label: m.ww_rating_tally_points(), value: fullCount(tally.pointsScored), of: fullCount(tally.pointsAvailable) }
			: null,
		score !== null ? { key: "score", label: m.ww_rating_tally_score(), value: percent(score) } : null,
		claim !== null ? { key: "claim", label: m.ww_rating_tally_step_claims(), value: claim } : null,
		place ? { key: "place", label: m.ww_rating_tally_place({ count: fullCount(place.of), peers: peersWord(tally, place.group) }), value: fullCount(place.rank), of: fullCount(place.of) } : null,
		tally.rating !== null
			? {
					key: "rating",
					label: m.ww_rating_tally_rating(),
					value: decimal(tally.rating, 1),
					sum: place ? { below: fullCount(atOrBelow(place)), of: fullCount(place.of), result: percent(tally.rating, tally.kind === "project" ? 0 : 1) } : undefined,
				}
			: null,
	];
	return steps.filter((s) => s !== null);
}

/** The card's finished state: the hero's number has landed and the reader is on the last table. */
export function tallyDone(tally: ScoreTally, litIndex: number, landed: boolean): boolean {
	return landed && litIndex >= LAST_TABLE && tally.tables.length > 0;
}

const PEERS: Record<string, () => string> = {
	developer_ish: m.ww_rating_trace_peers_developer_ish,
	landowner_ish: m.ww_rating_trace_peers_landowner_ish,
	producer_ish: m.ww_rating_trace_peers_producer_ish,
	research_ish: m.ww_rating_trace_peers_research_ish,
	supplier_ish: m.ww_rating_trace_peers_supplier_ish,
	ngo_ish: m.ww_rating_trace_peers_ngo_ish,
	marketplace_ish: m.ww_rating_trace_peers_marketplace_ish,
	nursery_ish: m.ww_rating_trace_peers_nursery_ish,
	sponsor_ish: m.ww_rating_trace_peers_sponsor_ish,
	all: m.ww_rating_trace_peers_all,
};

/** An org's peer group as the trace page and the tally both name it. */
export const peersOf = (group: string | null) => (group && PEERS[group] ? PEERS[group]() : m.ww_rating_trace_peers_none());


const peersWord = (tally: ScoreTally, group: string | null) => (tally.kind === "project" ? m.ww_rating_tally_peers_projects() : peersOf(group));

/** The one sentence that counts the group, or null without a rating and a place. */
export function ruleLine(tally: ScoreTally): string | null {
	const place = tally.place;
	if (!place || tally.rating === null) return null;
	return m.ww_rating_tally_rule({ below: fullCount(atOrBelow(place)), count: fullCount(place.of), peers: peersWord(tally, place.group) });
}

/** The place row's place line and its words, or null when the record is not ranked. */
export function placeLine(tally: ScoreTally): { ranked: string; place: string; short: string } | null {
	const place = tally.place;
	if (!place) return null;
	const group = place.group;
	const peers = peersWord(tally, group);
	const count = fullCount(place.of);
	const rank = fullCount(place.rank);
	const all = tally.kind === "project" || group === "all";
	return {
		ranked: all ? m.ww_rating_hero_ranked_all({ count, peers }) : m.ww_rating_hero_ranked({ count, peers }),
		place: m.ww_rating_trace_place({ rank, count }),
		short: m.ww_rating_tally_place_among({ rank, count, peers }),
	};
}

export const BLOCK_FLOOR = 16;
export const BLOCK_SPAN = 110;

export type TableBlock = { line: TallyLine; height: number; fill: number };

/** One block per table in order, as tall as the points it can earn out of the card's span, never under the floor; `fill` is the share earned, 0–1. */
export function tableBlocks(tables: TallyLine[]): TableBlock[] {
	const total = tables.reduce((n, t) => n + t.available, 0);
	return tables.map((line) => ({
		line,
		height: Math.max(BLOCK_FLOOR, total > 0 ? Math.round((BLOCK_SPAN * line.available) / total) : 0),
		fill: lineFill(line) ?? 0,
	}));
}

/** A table's share filled, 0–1; null where nothing was on offer, so it gets no bar. */
export function lineFill(line: TallyLine): number | null {
	return line.available === 0 ? null : Math.min(1, line.awarded / line.available);
}

/**
 * One table's line at `k` of its count (0–1): every line reads its final
 * figure, the active one counts its points up to it. A dash where nothing was
 * on offer.
 */
export function lineValue(line: TallyLine, k = 1): "–" | { awarded: number; available: number; fill: number } {
	const fill = lineFill(line);
	if (fill === null) return "–";
	const t = Math.min(1, Math.max(0, k));
	return { awarded: line.awarded * t, available: line.available, fill: fill * t };
}

/** Cubic ease-out between two figures; `t` is clamped to 0–1. */
export function tween(from: number, to: number, t: number): number {
	const k = Math.min(1, Math.max(0, t));
	return from + (to - from) * (1 - (1 - k) ** 3);
}

// Getters, so each read speaks the request's language; SSR shares this module across locales.
export const TABLE_LABELS: Readonly<Record<WeedsTable, string>> = {
	get projects() { return m.ww_rating_table_projects(); },
	get crop() { return m.ww_rating_table_crop(); },
	get planting() { return m.ww_rating_table_planting(); },
	get land() { return m.ww_rating_table_land(); },
	get polymorphic() { return m.ww_rating_table_polymorphic(); },
	get stakeholders() { return m.ww_rating_table_stakeholders(); },
	get sources() { return m.ww_rating_table_sources(); },
};
