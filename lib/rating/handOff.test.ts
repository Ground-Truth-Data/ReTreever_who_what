import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import WeedsTally from "../weeds/WeedsTally.svelte";
import NumberFollower from "./NumberFollower.svelte";
import type { ScoreTally } from "../whoWhatTypes";

const tally: ScoreTally = {
	kind: "org",
	scored: true,
	rating: 21.7,
	score: 12.3,
	pointsScored: 100,
	pointsAvailable: 800,
	planted: 0,
	measure: null,
	tables: [{ table: "projects", awarded: 10, available: 100 }],
	place: { rank: 5, of: 7, group: "all", peers: [1, 2, 3, 4, 5, 6, 21.7] },
	scoreRunId: "run-1",
	scoredAt: "2026-11-23T13:33:43.001Z",
	reconciled: true,
	org: { projects: 3, mean: 12.3, claimed: null, planted: 0, undisclosed: null, reviewed: false, ratio: null, claim: null },
};

const shown = (html: string, from: string) => html.slice(html.indexOf(from)).match(/<span class="rating-number[^>]*aria-label="([^"]*)"/)?.[1];

describe("the hand-off from the nav follower to the ledger", () => {
	it("shows the same whole number in both", () => {
		const follower = shown(render(NumberFollower, { props: { rating: 21.7, name: "A", on: true, overSoil: false, numberEl: null } }).body, 'class="glyphs');
		const ledger = shown(render(WeedsTally, { props: { tally, litIndex: 0, visible: true, open: {}, onpick: () => {} } }).body, 'class="tally strip');
		expect(follower).toBe("22");
		expect(ledger).toBe(follower);
	});
});
