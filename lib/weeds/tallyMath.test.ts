import { describe, expect, it } from "vitest";
import { m } from "$parent/src/lib/paraglide/messages";
import { WEEDS_TABLES, type ScoreTally, type TallyLine } from "../whoWhatTypes";
import {
	TABLE_LABELS,
	attributeCounts,
	BLOCK_FLOOR,
	BLOCK_SPAN,
	chainSteps,
	lineFill,
	lineValue,
	placeLine,
	runningPoints,
	ruleLine,
	sumsThrough,
	tableBlocks,
	tallyDone,
	tween,
} from "./tallyMath";

// The demo project e-ln5pa3mmvn39ogex, 594 / 672, as the host answers it.
const DEMO: TallyLine[] = [
	{ table: "projects", awarded: 4, available: 5 },
	{ table: "crop", awarded: 5, available: 14 },
	{ table: "planting", awarded: 0, available: 0 },
	{ table: "land", awarded: 576, available: 624 },
	{ table: "polymorphic", awarded: 0, available: 15 },
	{ table: "stakeholders", awarded: 0, available: 2 },
	{ table: "sources", awarded: 9, available: 12 },
];

describe("sumsThrough", () => {
	it("accumulates tab by tab and closes on the hero's number", () => {
		expect(sumsThrough(DEMO, 0)).toEqual({ scored: 4, available: 5, pct: 80 });
		expect(sumsThrough(DEMO, 1)).toEqual({ scored: 9, available: 19, pct: 47.4 });
		expect(sumsThrough(DEMO, 2)).toEqual({ scored: 9, available: 19, pct: 47.4 });
		expect(sumsThrough(DEMO, 3)).toEqual({ scored: 585, available: 643, pct: 91 });
		expect(sumsThrough(DEMO, 6)).toEqual({ scored: 594, available: 672, pct: 88.4 });
	});

	it("has no percentage while nothing is on offer", () => {
		const bare = WEEDS_TABLES.map((table) => ({ table, awarded: 0, available: 0 }));
		expect(sumsThrough(bare, 6)).toEqual({ scored: 0, available: 0, pct: null });
		expect(sumsThrough(DEMO, -1)).toEqual({ scored: 0, available: 0, pct: null });
	});
});

// ACTIVE TREES as the host answers it: the tables sum to 513, the stored score is 514 of 560.
const ACTIVE: TallyLine[] = [
	{ table: "projects", awarded: 4, available: 5 },
	{ table: "crop", awarded: 0, available: 0 },
	{ table: "planting", awarded: 13, available: 16 },
	{ table: "land", awarded: 479, available: 507 },
	{ table: "polymorphic", awarded: 2, available: 14 },
	{ table: "stakeholders", awarded: 6, available: 6 },
	{ table: "sources", awarded: 9, available: 12 },
];
const project: ScoreTally = {
	kind: "project",
	scored: true,
	rating: 91.8,
	score: 91.8,
	pointsScored: 514,
	pointsAvailable: 560,
	planted: 20,
	measure: { kind: "trees", value: 20 },
	tables: ACTIVE,
	place: { rank: 2, of: 5, group: null, peers: [10, 40, 60, 91.8, 95] },
	scoreRunId: "run-1",
	scoredAt: "2026-11-23T13:33:43.001Z",
	reconciled: true,
};
// P-TREE ADOPTION UGANDA's shape: 22 projects' mean 64.4, no reviewed claim, 13th of 46 developers at 73.9.
const org: ScoreTally = {
	...project,
	kind: "org",
	rating: 73.9,
	score: 64.4,
	org: { projects: 22, mean: 64.4, claimed: null, planted: 16630, undisclosed: null, reviewed: false, ratio: null, claim: null },
	place: { rank: 13, of: 46, group: "developer_ish", peers: Array.from({ length: 46 }, (_, i) => i * 2) },
};

describe("runningPoints", () => {
	it("counts the tables' running sums before the last tab, the stored totals on it", () => {
		expect(runningPoints(project, 0)).toMatchObject({ scored: 4, available: 5 });
		expect(runningPoints(project, 5)).toMatchObject({ scored: 504, available: 548 });
		expect(runningPoints(project, 6)).toEqual({ scored: 514, available: 560 });
		expect(runningPoints({ ...project, pointsScored: null, pointsAvailable: null }, 6)).toEqual({ scored: 513, available: 560 });
	});
});

describe("the chain", () => {
	const keys = (t: ScoreTally) => chainSteps(t).map((s) => s.key);

	it("walks an org with no claim from points to the rating, from the answer's own figures", () => {
		const t = { ...org, pointsScored: 1470, pointsAvailable: 2320 };
		expect(keys(t)).toEqual(["points", "score", "place", "rating"]);
		const [points, score, place, rating] = chainSteps(t);
		expect(points).toMatchObject({ key: "points", value: "1,470", of: "2,320" });
		expect(score.value).toMatch(/^64\.4\s?%$/);
		expect(place).toMatchObject({ key: "place", value: "13", of: "46" });
		expect(place.label).toBe(m.ww_rating_tally_place({ count: "46", peers: "developers" }));
		expect(rating.value).toBe("73.9");
		expect(rating.sum).toMatchObject({ below: "34", of: "46" });
		expect(rating.sum?.result).toMatch(/^73\.9\s?%$/);
	});

	it("shows a project's result whole, as it is stored", () => {
		expect(chainSteps(project).find((s) => s.key === "rating")?.sum?.result).toMatch(/^\d+\s?%$/);
	});

	it("adds the disclosure ratio between the score and the place when a reviewed claim is counted", () => {
		const t = { ...org, org: { ...org.org!, reviewed: true, ratio: 0.42, claim: null } };
		expect(keys(t)).toEqual(["points", "score", "claim", "place", "rating"]);
		expect(chainSteps(t).find((s) => s.key === "claim")?.value).toBe("× 0.42");
		expect(chainSteps({ ...t, org: { ...t.org!, ratio: 1.3 } }).find((s) => s.key === "claim")?.value).toBe("× 1");
	});

	it("leaves the ratio out for an unreviewed claim, a missing ratio and every project", () => {
		expect(keys({ ...org, org: { ...org.org!, reviewed: false, ratio: 0.5, claim: null } })).not.toContain("claim");
		expect(keys({ ...org, org: { ...org.org!, reviewed: true, ratio: null, claim: null } })).not.toContain("claim");
		expect(keys(project)).toEqual(["points", "score", "place", "rating"]);
	});

	it("reads a project's score as stored, and an org's before any claim step as the mean of its projects", () => {
		expect(chainSteps(project)[1].value).toMatch(/^91\.8\s?%$/);
		const claimed = { ...org, score: 30, org: { ...org.org!, mean: 64.4, reviewed: true, ratio: 0.5, claim: null } };
		expect(chainSteps(claimed)[1].value).toMatch(/^64\.4\s?%$/);
	});

	it("drops a step whose number the answer does not carry, and computes no stand-in", () => {
		expect(keys({ ...project, pointsScored: null })).toEqual(["score", "place", "rating"]);
		expect(keys({ ...project, pointsAvailable: null })).toEqual(["score", "place", "rating"]);
		expect(keys({ ...project, score: null })).toEqual(["points", "place", "rating"]);
		expect(keys({ ...project, place: null })).toEqual(["points", "score", "rating"]);
		expect(keys({ ...project, rating: null })).toEqual(["points", "score", "place"]);
		expect(keys({ ...org, org: { ...org.org!, projects: 0, mean: null } })).not.toContain("score");
	});

	it("never counts attributes filled", () => {
		expect(keys(org)).not.toContain("filled" as never);
	});

	it("states the rule with the group's size and its word, and not at all without a rating or a place", () => {
		expect(ruleLine(org)).toBe(m.ww_rating_tally_rule({ below: "34", count: "46", peers: "developers" }));
		expect(ruleLine(project)).toBe(m.ww_rating_tally_rule({ below: "4", count: "5", peers: "projects" }));
		expect(ruleLine({ ...org, place: null })).toBeNull();
		expect(ruleLine({ ...org, rating: null })).toBeNull();
	});
});

describe("the blocks", () => {
	it("stacks the seven tables in order, each as tall as the points it can earn, the smallest held at the floor", () => {
		const blocks = tableBlocks(DEMO);
		expect(blocks.map((b) => b.line.table)).toEqual([...WEEDS_TABLES]);
		const tallest = blocks.reduce((a, b) => (b.height > a.height ? b : a));
		expect(tallest.line.table).toBe("land");
		expect(tallest.height).toBe(Math.round(BLOCK_SPAN * (624 / 672)));
		expect(Math.min(...blocks.map((b) => b.height))).toBe(BLOCK_FLOOR);
		expect(blocks[2].height).toBe(BLOCK_FLOOR);
	});

	it("is proportional to points available above the floor", () => {
		const lines: TallyLine[] = [
			{ table: "projects", awarded: 0, available: 100 },
			{ table: "crop", awarded: 0, available: 50 },
		];
		const [a, b] = tableBlocks(lines);
		expect(a.height).toBe(Math.round((BLOCK_SPAN * 100) / 150));
		expect(b.height).toBe(Math.round((BLOCK_SPAN * 50) / 150));
	});

	it("fills by the share earned, and not at all where nothing is on offer", () => {
		const blocks = tableBlocks(DEMO);
		expect(blocks[0].fill).toBe(0.8);
		expect(blocks[2].fill).toBe(0);
	});
});

describe("tallyDone", () => {
	it("is finished on the last table once the hero's number has landed", () => {
		expect(tallyDone(org, 6, true)).toBe(true);
		expect(tallyDone(org, 5, true)).toBe(false);
		expect(tallyDone(org, 6, false)).toBe(false);
	});
});

describe("the peers", () => {
	it("names the group as the trace page does", () => {
		expect(placeLine(org)).toMatchObject({
			place: m.ww_rating_trace_place({ rank: "13", count: "46" }),
			short: m.ww_rating_tally_place_among({ rank: "13", count: "46", peers: "developers" }),
		});
		expect(placeLine(org)?.ranked).toBe(m.ww_rating_hero_ranked({ count: "46", peers: "developers" }));
		expect(placeLine({ ...org, place: { ...org.place!, group: "all" } })?.ranked).toBe(m.ww_rating_hero_ranked_all({ count: "46", peers: "organizations" }));
		expect(placeLine(project)?.ranked).toBe(m.ww_rating_hero_ranked_all({ count: "5", peers: "projects" }));
		expect(placeLine({ ...org, place: null })).toBeNull();
	});
});

describe("a table's line", () => {
	it("reads its final figure, or counts up to it while lit", () => {
		expect(lineValue(ACTIVE[0])).toEqual({ awarded: 4, available: 5, fill: 0.8 });
		expect(lineValue(ACTIVE[0], 0)).toEqual({ awarded: 0, available: 5, fill: 0 });
		expect(lineValue(ACTIVE[0], 0.5)).toEqual({ awarded: 2, available: 5, fill: 0.4 });
	});

	it("is a dash with nothing on offer, and 0 of what it offers with no record", () => {
		expect(lineValue(ACTIVE[1])).toBe("–");
		expect(lineFill(ACTIVE[1])).toBeNull();
		expect(lineValue({ table: "planting", awarded: 0, available: 16 })).toEqual({ awarded: 0, available: 16, fill: 0 });
	});
});

describe("tween", () => {
	it("starts at `from`, ends at `to`, and eases out", () => {
		expect(tween(4, 594, 0)).toBe(4);
		expect(tween(4, 594, 1)).toBe(594);
		expect(tween(0, 100, 0.5)).toBe(87.5);
		expect(tween(100, 0, 0.5)).toBe(12.5);
	});

	it("is monotone and clamps past the ends", () => {
		let last = -1;
		for (let i = 0; i <= 20; i++) {
			const v = tween(0, 594, i / 20);
			expect(v).toBeGreaterThanOrEqual(last);
			last = v;
		}
		expect(tween(0, 10, -1)).toBe(0);
		expect(tween(0, 10, 2)).toBe(10);
	});
});

describe("the words", () => {
	it("name every table once", () => {
		for (const t of WEEDS_TABLES) {
			expect(TABLE_LABELS[t]).toMatch(/^[A-Z]/);
		}
	});
});

describe("attributeCounts", () => {
	const answer = (table: (typeof WEEDS_TABLES)[number], filled: number[]) => ({
		table,
		platforms: [],
		attributes: filled.map((f, i) => ({ field: `T.f${i}`, label: "x", kind: "text" as const, pointsAwarded: null, pointsAvailable: null, filled: f, records: 3, sources: [], example: null })),
	});

	it("sums every table's offered attributes and those any record fills", () => {
		const all = Object.fromEntries(WEEDS_TABLES.map((t, i) => [t, answer(t, i === 2 ? [1, 0, 3] : [0, 2])]));
		expect(attributeCounts(all)).toEqual({ possible: 15, filled: 8 });
	});

	it("has no figure until every table has answered", () => {
		expect(attributeCounts({ projects: answer("projects", [1]) })).toBeNull();
		expect(attributeCounts({})).toBeNull();
	});
});
