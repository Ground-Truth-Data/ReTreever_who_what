import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import WeedsTally from "./WeedsTally.svelte";
import { peersOf } from "./tallyMath";
import { m } from "$parent/src/lib/paraglide/messages";
import type { ScoreTally } from "../whoWhatTypes";

const org: ScoreTally = {
	kind: "org",
	scored: true,
	rating: 85.7,
	score: 64.8,
	pointsScored: 58126,
	pointsAvailable: 89712,
	planted: 0,
	measure: null,
	tables: [
		{ table: "projects", awarded: 1368, available: 1835 },
		{ table: "crop", awarded: 0, available: 6973 },
		{ table: "planting", awarded: 4058, available: 5872 },
		{ table: "land", awarded: 45364, available: 54090 },
		{ table: "polymorphic", awarded: 512, available: 5138 },
		{ table: "stakeholders", awarded: 3868, available: 11582 },
		{ table: "sources", awarded: 2956, available: 4222 },
	],
	place: { rank: 2, of: 7, group: "marketplace_ish", peers: [23.3, 24.5, 35.5, 40.9, 41.3, 64.8, 70.6] },
	scoreRunId: "run-1",
	scoredAt: "2026-11-23T13:33:43.001Z",
	reconciled: true,
	org: { projects: 367, mean: 64.8, claimed: null, planted: 0, undisclosed: null, reviewed: false, ratio: null, claim: null },
};

const withClaim = (claim: NonNullable<ScoreTally["org"]>["claim"]): ScoreTally => ({ ...org, org: { ...org.org!, claim } });
const draw = (props: Partial<{ litIndex: number; landed: boolean; traceHref: string; name: string; tally: ScoreTally }> = {}) =>
	render(WeedsTally, { props: { tally: org, litIndex: 0, visible: true, open: {}, onpick: () => {}, ...props } }).body.replace(/<!--[\s\S]*?-->/g, "");
const blocks = (html: string) => [...html.matchAll(/<button[^>]*class="seg\b[^>]*>/g)].map((x) => x[0]);
const card = (html: string) => html.slice(html.indexOf("<aside"), html.indexOf("</aside>"));
const strip = (html: string) => {
	const end = html.indexOf('class="trace-end');
	return html.slice(html.indexOf('class="tally strip'), end === -1 ? undefined : end);
};

describe("the tally card", () => {
	it("shows every figure on the first table: the chain's steps, the rule, a block for every table with its points", () => {
		const html = card(draw());
		expect(html.match(/<li class="(points|score|claim|place|rating)\b/g)).toHaveLength(4);
		expect(html).toMatch(/<li class="rating sum\b/);
		expect(html).toContain("6 ÷ 7");
		expect(html).toContain("meaning");
		expect(html).not.toMatch(/<li class="(possible|filled|share)\b/);
		expect(html.match(/<button[^>]*class="seg\b/g)).toHaveLength(7);
		expect(html).not.toMatch(/class="[^"]*\bwait\b/);
		expect(html).toContain("85.7");
		expect(card(html)).toContain("How 86 adds up");
		expect(html).toMatch(/<p class="run\b/);
		// Every table reads its figure before it is dug: the last one included.
		expect(html).toContain("2,956 / 4,222");
		expect(html).not.toContain(">·<");
	});

	it("makes each table block a button that names its layer and says whether it is open", () => {
		const shut = blocks(card(draw()));
		expect(shut).toHaveLength(7);
		expect(shut.every((b) => b.includes('aria-expanded="false"'))).toBe(true);
		expect(shut[1]).toContain('aria-controls="layer-crop"');
		const crop = blocks(card(render(WeedsTally, { props: { tally: org, litIndex: 0, visible: true, open: { crop: true }, onpick: () => {} } }).body));
		expect(crop.filter((b) => b.includes('aria-expanded="true"'))).toHaveLength(1);
		expect(crop[1]).toContain('aria-expanded="true"');
		expect(card(draw())).not.toMatch(/<div class="face"[^>]*aria-hidden/);
	});

	it("lights one line, the table in hand", () => {
		for (const litIndex of [0, 3]) {
			const html = card(draw({ litIndex }));
			expect(html.match(/<button[^>]*class="[^"]*\blit\b/g)).toHaveLength(1);
		}
	});

	it("is finished on the last table, and not before", () => {
		expect(draw({ litIndex: 6 })).toMatch(/<aside class="tally corner[^"]*\bdone\b/);
		expect(draw({ litIndex: 5 })).not.toMatch(/<aside class="tally corner[^"]*\bdone\b/);
		expect(draw({ litIndex: 6, landed: false })).not.toMatch(/<aside class="tally corner[^"]*\bdone\b/);
	});

	it("keeps the trace link out of the card and the strip, once after them", () => {
		const html = draw({ traceHref: "/who/a-a/score" });
		expect(card(html)).not.toContain('href="/who/a-a/score"');
		expect(strip(html)).not.toMatch(/<a\s/);
		expect(html.match(/href="\/who\/a-a\/score"/g)).toHaveLength(1);
		expect(html.indexOf('href="/who/a-a/score"')).toBeGreaterThan(html.indexOf('class="tally strip'));
	});

	it("offers the summary to print or download only when it can name the record, in the card and the strip", () => {
		expect(draw()).not.toContain('class="export');
		const html = draw({ name: "Plant for the Planet" });
		expect(card(html).match(/<button(?![^>]*class="seg)/g)).toHaveLength(2);
		expect(html.match(/class="export/g)).toHaveLength(2);
	});

	it("links the public scoring code from the card and the foot, and ends with the peers line, whether or not there is a trace page", () => {
		for (const traceHref of [undefined, "/who/a-a/score"]) {
			const html = draw({ traceHref });
			const foot = html.slice(html.indexOf('class="trace-end'));
			expect(foot).toContain(m.ww_rating_hero_ranked({ count: "7", peers: peersOf("marketplace_ish") }));
			expect(foot).toMatch(/<a[^>]*href="https:\/\/github\.com\/Ground-Truth-Data\/ReTreever_ratings"[^>]*target="_blank"/);
			expect(card(html)).toMatch(/<a[^>]*href="https:\/\/github\.com\/Ground-Truth-Data\/ReTreever_ratings"[^>]*target="_blank"/);
		}
	});

	it("draws the mark with one dimension set and the other auto, so it keeps its aspect", () => {
		const html = draw();
		expect(html).toContain('viewBox="0 0 16 16"');
		expect(html).not.toMatch(/<svg[^>]*\swidth=/);
	});
});

describe("the claim the number uses", () => {
	const foot = (html: string) => html.slice(html.indexOf('class="trace-end'));

	it("names the claim and links the page it was made on, in a new tab", () => {
		const html = foot(draw({ tally: withClaim({ trees: 170000000, at: "2024-03-12T00:00:00.000Z", page: "https://example.org/about", years: null }) }));
		expect(html).toContain("170,000,000");
		expect(html).toMatch(/<a href="https:\/\/example\.org\/about"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
	});

	it("shows the size with no link when no public page holds the claim", () => {
		const html = foot(draw({ tally: withClaim({ trees: 5000, at: null, page: null, years: null }) }));
		expect(html).toContain("5,000");
		expect(html.match(/<a /g)).toHaveLength(1);
	});

	it("lists each year with its own link when the figure is years added up, and offers no link for the sum", () => {
		const html = foot(draw({ tally: withClaim({ trees: 250000, at: null, page: null, years: [{ from: 2022, to: 2022, trees: 100000, page: "https://example.org/2022" }, { from: 2023, to: 2024, trees: 150000, page: null }] }) }));
		expect(html).toContain("250,000");
		expect(html).toContain("100,000");
		expect(html).toContain("150,000");
		expect(html.match(/<li/g)).toHaveLength(2);
		expect(html.match(/href="https:\/\/example\.org/g)).toHaveLength(1);
	});

	it("says there is no claim on file when the score counts none, with no ratio step in the chain", () => {
		const html = draw({ tally: withClaim(null) });
		expect(foot(html)).toMatch(/<p class="claim[ "]/);
		expect(card(html)).not.toMatch(/<li class="claim\b/);
	});

	it("adds the ratio step when a reviewed claim is counted", () => {
		const t = { ...withClaim({ trees: 10, at: null, page: null, years: null }), org: { ...org.org!, reviewed: true, ratio: 0.5, claim: { trees: 10, at: null, page: null, years: null } } };
		expect(card(draw({ tally: t }))).toMatch(/<li class="claim\b/);
	});

	it("says nothing about claims for a project", () => {
		const { org: _, ...bare } = org;
		expect(foot(draw({ tally: { ...bare, kind: "project" } }))).not.toMatch(/<p class="claim[ "]/);
	});
});
