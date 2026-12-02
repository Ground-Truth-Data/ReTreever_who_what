// @vitest-environment happy-dom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, describe, expect, it, vi } from "vitest";
import WeedsSources, { MARKS } from "./WeedsSources.svelte";
import type { WeedsAttribute, WeedsTable } from "../whoWhatTypes";

const attr = (field: string, filled: number, sources: string[]): WeedsAttribute => ({
	field,
	label: "ww_rating_column_unit",
	kind: "text",
	pointsAwarded: 0,
	pointsAvailable: 10,
	filled,
	records: 2,
	sources,
	example: null,
});

const platforms = [
	{ name: "Arbor Atlas", mark: 0, page: "https://arbor.example/p/7" },
	{ name: "Rootbook", mark: 3, page: null },
];
const attributes = [
	attr("LandTable.landName", 2, ["Arbor Atlas", "Rootbook"]),
	attr("LandTable.hectares", 1, ["Arbor Atlas"]),
	attr("LandTable.country", 0, []),
	attr("OrganizationTable.website", 2, []),
];

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
	if (app) unmount(app);
	app = null;
	document.body.innerHTML = "";
});

function legend(more: { still?: boolean; platforms?: typeof platforms } = {}) {
	const state = $state({ pressed: null as string | null, table: "land" as WeedsTable });
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(WeedsSources, {
		target,
		props: {
			platforms: more.platforms ?? platforms,
			attributes,
			still: more.still,
			get table() {
				return state.table;
			},
			get pressed() {
				return state.pressed;
			},
			set pressed(v: string | null) {
				state.pressed = v;
			},
		},
	});
	flushSync();
	const chips = [...target.querySelectorAll<HTMLElement>("[data-platform]")];
	return { state, target, chips };
}
const click = (el: Element) => {
	el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
	flushSync();
};
const pressed = (chips: HTMLElement[]) => chips.map((c) => c.getAttribute("aria-pressed"));

describe("the legend's page links", () => {
	it("a platform with a page gets one link beside its chip, named for the platform; one without gets none", () => {
		const { target } = legend();
		const links = [...target.querySelectorAll<HTMLAnchorElement>("a")];
		expect(links).toHaveLength(1);
		expect(links[0].getAttribute("href")).toBe("https://arbor.example/p/7");
		expect(links[0].getAttribute("target")).toBe("_blank");
		expect(links[0].getAttribute("rel")).toBe("noopener");
		expect(links[0].getAttribute("aria-label")).toContain("Arbor Atlas");
		expect(links[0].closest("[data-platform]")).toBeNull();
	});

	it("pressing the chip still picks the platform; pressing the link does not", () => {
		const { state, target, chips } = legend();
		target.addEventListener("click", (e) => e.preventDefault());
		click(target.querySelector("a") as Element);
		expect(state.pressed).toBeNull();
		click(chips[0]);
		expect(state.pressed).toBe("Arbor Atlas");
	});

	it("a tab that lists records, with no chip to press, still links the page", () => {
		const { target } = legend({ still: true });
		expect(target.querySelectorAll("a")).toHaveLength(1);
		expect(target.querySelector("button")).toBeNull();
	});

	it("a page that is not http or https draws no link", () => {
		const { target } = legend({ platforms: [{ name: "Arbor Atlas", mark: 0, page: "javascript:alert(1)" }] });
		expect(target.querySelector("a")).toBeNull();
	});
});

describe("the legend's chips", () => {
	it("one chip per platform, each counting the attributes it fills out of the tab's", () => {
		const { chips } = legend();
		expect(chips.map((c) => c.dataset.platform)).toEqual(["Arbor Atlas", "Rootbook"]);
		expect(chips[0].querySelector("small")?.textContent).toMatch(/\b2\b[\s\S]*\b4\b/);
		expect(chips[1].querySelector("small")?.textContent).toMatch(/\b1\b[\s\S]*\b4\b/);
	});

	it("a press picks the platform, a second press lets it go, and aria-pressed follows", () => {
		const { state, chips } = legend();
		expect(pressed(chips)).toEqual(["false", "false"]);
		click(chips[0]);
		expect(state.pressed).toBe("Arbor Atlas");
		expect(pressed(chips)).toEqual(["true", "false"]);
		click(chips[0]);
		expect(state.pressed).toBeNull();
		expect(pressed(chips)).toEqual(["false", "false"]);
	});

	it("only one is pressed at a time", () => {
		const { state, chips } = legend();
		click(chips[0]);
		click(chips[1]);
		expect(state.pressed).toBe("Rootbook");
		expect(pressed(chips)).toEqual(["false", "true"]);
	});

	it("a change of tab lets the pressed platform go", () => {
		const { state, chips } = legend();
		click(chips[1]);
		state.table = "stakeholders";
		flushSync();
		expect(state.pressed).toBeNull();
		expect(pressed(chips)).toEqual(["false", "false"]);
	});

	it("a tab that lists records names its platforms and offers nothing to press", () => {
		const { target, chips } = legend({ still: true });
		expect(chips.map((c) => c.dataset.platform)).toEqual(["Arbor Atlas", "Rootbook"]);
		expect(target.querySelectorAll("button")).toHaveLength(0);
		expect(target.querySelectorAll("small")).toHaveLength(0);
	});

	it("an answer with no platform shows no legend", () => {
		expect(legend({ platforms: [] }).target.querySelector("[role=group]")).toBeNull();
	});
});

describe("a platform's mark", () => {
	it("is its own: two platforms never draw the same one", () => {
		expect(new Set(MARKS.map((s) => `${s.shape}:${s.hollow}`)).size).toBe(MARKS.length);
		const { chips } = legend();
		const drawn = chips.map((c) => `${c.querySelector("path")?.getAttribute("d")}:${c.querySelector("svg")?.classList.contains("hollow")}`);
		expect(new Set(drawn).size).toBe(2);
	});

	it("a place past the last mark draws nothing, never another platform's shape", () => {
		const loud = vi.spyOn(console, "error").mockImplementation(() => {});
		const { chips } = legend({ platforms: [{ name: "Arbor Atlas", mark: 0 }, { name: "Zed", mark: MARKS.length }] });
		expect(chips[0].querySelector("svg")).not.toBeNull();
		expect(chips[1].querySelector("svg")).toBeNull();
		expect(loud).toHaveBeenCalled();
		loud.mockRestore();
	});
});
