// @vitest-environment happy-dom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import RatingPage from "./RatingPage.svelte";
import type { ScoreTally } from "../whoWhatTypes";

// The curtain reaches SvelteKit's `$app/navigation`, which the unit config does not alias.
vi.mock("../stage/curtain.svelte", () => ({ CURTAIN_CLIP: "tree-curtains", curtain: { href: null, token: 0, wanted: false, warm() {}, wipe() {} } }));

const tally = (kind: "org" | "project"): ScoreTally => ({
	kind,
	scored: true,
	rating: 85.7,
	score: 64.8,
	pointsScored: 58126,
	pointsAvailable: 89712,
	planted: 0,
	measure: null,
	tables: [{ table: kind === "org" ? "projects" : "land", awarded: 1368, available: 1835 }],
	place: { rank: 2, of: 7, group: kind === "org" ? "marketplace_ish" : null, peers: [23.3, 24.5, 35.5, 40.9, 41.3, 64.8, 70.6] },
	scoreRunId: "run-1",
	scoredAt: "2026-11-23T13:33:43.001Z",
	reconciled: true,
	org: null,
} as ScoreTally);

beforeAll(() => {
	vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });
	vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
	if (app) unmount(app);
	app = null;
	document.body.innerHTML = "";
});

const page = (tab: "orgs" | "projects", kind: "org" | "project") => {
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(RatingPage, {
		target,
		props: {
			tab,
			record: { key: "k", name: "Riverbend", rating: 85.7, scoreRunId: "run-1" },
			weedsHref: (t: string) => `/weeds/${t}`,
			tally: tally(kind),
		},
	});
	flushSync();
	return target;
};

describe.each([
	["an organization", "orgs", "org"],
	["a project", "projects", "project"],
] as const)("the rating page of %s", (_label, tab, kind) => {
	it("draws the peers line in the tally and not in the hero", () => {
		const root = page(tab, kind);
		const hero = root.querySelector(".rating-hero");
		const foot = root.querySelector(".trace-end");
		expect(hero).not.toBeNull();
		expect(foot).not.toBeNull();
		expect(hero!.querySelector(".ranked")).toBeNull();
		expect(foot!.querySelector(".ranked")).not.toBeNull();
	});
});
