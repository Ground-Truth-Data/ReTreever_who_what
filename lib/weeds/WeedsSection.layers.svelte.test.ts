// @vitest-environment happy-dom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WeedsSection from "./WeedsSection.svelte";
import { WEEDS_TABLES, type WeedsAttribute, type WeedsAttributes, type WeedsTable } from "../whoWhatTypes";

const platforms = [
	{ name: "Arbor Atlas", id: "a", mark: 0, page: null },
	{ name: "Rootbook", id: "r", mark: 1, page: null },
];
const attr = (field: string, filled: number, awarded: number, sources: string[] = [], example = "a value"): WeedsAttribute => ({
	field,
	label: "ww_rating_column_unit",
	kind: "text",
	pointsAwarded: awarded,
	pointsAvailable: 10,
	filled,
	records: 2,
	sources,
	example: filled > 0 ? example : null,
});

// Each table gets three attributes: published, in some records, missing.
const RECORD: Record<WeedsTable, string> = {
	projects: "ProjectTable",
	crop: "CropTable",
	planting: "PlantingTable",
	land: "LandTable",
	polymorphic: "MiscTable",
	stakeholders: "StakeholderTable",
	sources: "SourceTable",
};
const MORE = ["four", "five", "six", "seven"];
// Seven attributes a layer keeps its cells; `shape` lets a test give one layer another list.
let shape: Partial<Record<WeedsTable, WeedsAttribute[]>> = {};
let projectTotal = 3;
const answerFor = (table: WeedsTable): WeedsAttributes => ({
	table,
	attributes: shape[table] ?? [
		attr(`${RECORD[table]}.one`, 2, 10, ["Arbor Atlas"], table === "crop" || table === "planting" ? "price 5" : "a value"),
		attr(`${RECORD[table]}.two`, 1, 4, ["Rootbook"]),
		attr(`${RECORD[table]}.three`, 0, 0),
		...MORE.map((n) => attr(`${RECORD[table]}.${n}`, 1, 4)),
	],
	platforms,
	...(table === "projects"
		? {
				projects: {
					columns: [
						{ key: "projectName", label: "Project", kind: "text" as const },
						{ key: "platformId", label: "Platform", kind: "key" as const },
					],
					rows: [
						{ projectName: "Project p1", projectKey: "p1", platformId: "a" },
						{ projectName: "Project p2", projectKey: "p2", platformId: "r" },
						{ projectName: "Project p3", projectKey: "p3", platformId: "a" },
					],
					filled: ["projectName"],
					total: projectTotal,
				},
			}
		: {}),
});

// This child's happy-dom gives a table section no `rows`, which WeedsProjects reads to measure its head.
const sectionRows = Object.getOwnPropertyDescriptor(HTMLTableSectionElement.prototype, "rows");
let asked: string[] = [];
beforeEach(() => {
	Object.defineProperty(HTMLTableSectionElement.prototype, "rows", { configurable: true, get() { return (this as HTMLElement).querySelectorAll("tr"); } });
	asked = [];
	projectTotal = 3;
	shape = {};
	vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
	vi.stubGlobal("scrollTo", () => {});
	vi.stubGlobal("fetch", async (url: string) => {
		asked.push(url);
		return new Response(JSON.stringify(answerFor(url.replace("/weeds/", "") as WeedsTable)));
	});
});

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
	if (sectionRows) Object.defineProperty(HTMLTableSectionElement.prototype, "rows", sectionRows);
	else delete (HTMLTableSectionElement.prototype as { rows?: unknown }).rows;
	if (app) unmount(app);
	app = null;
	document.body.innerHTML = "";
	vi.unstubAllGlobals();
});

const until = async (ok: () => boolean) => {
	for (let i = 0; i < 150 && !ok(); i++) await new Promise((r) => setTimeout(r, 20));
	flushSync();
};
const layer = (table: WeedsTable) => document.querySelector<HTMLElement>(`#layer-${table}`) as HTMLElement;
const head = (table: WeedsTable) => layer(table).querySelector<HTMLButtonElement>(".head") as HTMLButtonElement;
const cells = (table: WeedsTable) => [...layer(table).querySelectorAll<HTMLButtonElement>(".cell")];
const litRows = () => [...document.querySelectorAll<HTMLElement>(".rows tbody tr.lit")].map((r) => r.dataset.field);
const click = (el: Element) => {
	(el as HTMLElement).click();
	flushSync();
};

async function mountSection(props: Partial<{ tab: "orgs" | "projects" }> = {}) {
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(WeedsSection, { target, props: { tab: "orgs", href: (t: WeedsTable) => `/weeds/${t}`, ...props } });
	await until(() => cells("sources").length > 0 && cells("projects").length > 0);
	return target;
}

describe("the seven layers", () => {
	it("asks for all seven tables at once, without waiting for a click", async () => {
		await mountSection();
		expect([...asked].sort()).toEqual(WEEDS_TABLES.map((t) => `/weeds/${t}`).sort());
	});

	it("stands every layer in the page in table order, each with a cell per attribute and every layer shut", async () => {
		await mountSection();
		expect([...document.querySelectorAll(".layer")].map((l) => (l as HTMLElement).dataset.table)).toEqual([...WEEDS_TABLES]);
		for (const t of WEEDS_TABLES) {
			expect(cells(t)).toHaveLength(7);
			expect(head(t).getAttribute("aria-expanded")).toBe("false");
		}
		expect(document.querySelector("table")).toBeNull();
	});

	it("tells a cell's state in its accessible name, three different ways", async () => {
		await mountSection();
		const names = cells("land").slice(0, 3).map((c) => c.getAttribute("aria-label"));
		expect(new Set(names).size).toBe(3);
		expect(cells("land").slice(0, 3).map((c) => c.className.split(" ").filter((k) => ["published", "partial", "missing"].includes(k)).join())).toEqual(["published", "partial", "missing"]);
	});
});

describe("a shut layer by its size", () => {
	const six = (table: WeedsTable, published: number) =>
		["a", "b", "c", "d", "e", "f"].map((n, i) => attr(`${RECORD[table]}.${n}`, i < published ? 1 : 0, i < published ? 4 : 0));
	const input = () => document.querySelector<HTMLInputElement>(".bar-input") as HTMLInputElement;
	const none = (table: WeedsTable) => layer(table).querySelector(".none");

	it("an empty layer shows one line and no cells", async () => {
		shape = { polymorphic: six("polymorphic", 0) };
		await mountSection();
		expect(cells("polymorphic")).toHaveLength(0);
		expect(layer("polymorphic").querySelector("table")).toBeNull();
		expect(none("polymorphic")).not.toBeNull();
		expect(none("land")).toBeNull();
	});

	it("a layer of six with one published shows its rows and no cells, and opening keeps them", async () => {
		shape = { projects: six("projects", 1) };
		await mountSection();
		expect(cells("projects")).toHaveLength(0);
		expect(layer("projects").querySelectorAll(".rows tbody tr")).toHaveLength(6);
		click(head("projects"));
		expect(layer("projects").querySelectorAll(".rows tbody tr")).toHaveLength(6);
		expect(layer("projects").querySelector(".weeds-table")).not.toBeNull();
	});

	it("a layer of seven keeps its cells", async () => {
		await mountSection();
		expect(cells("sources")).toHaveLength(7);
		expect(layer("sources").querySelector("table")).toBeNull();
	});

	it("the filter narrows the rows of a small shut layer", async () => {
		shape = { crop: six("crop", 6).map((a, i) => ({ ...a, example: i === 0 ? "price 5" : "a value" })) };
		await mountSection();
		input().value = "price";
		input().dispatchEvent(new Event("input", { bubbles: true }));
		flushSync();
		expect(layer("crop").hidden).toBe(false);
		expect(layer("crop").querySelectorAll(".rows tbody tr")).toHaveLength(1);
	});

	it("a cell-less small layer still lights the row a click names once opened", async () => {
		shape = { projects: six("projects", 6) };
		await mountSection();
		click(head("projects"));
		expect(layer("projects").querySelectorAll(".rows tbody tr")).toHaveLength(6);
	});
});

describe("a layer's header", () => {
	it("opens its layer to a table and shuts it again, several layers at once", async () => {
		await mountSection();
		click(head("crop"));
		click(head("sources"));
		for (const t of ["crop", "sources"] as const) {
			expect(head(t).getAttribute("aria-expanded")).toBe("true");
			expect(layer(t).querySelectorAll(".rows tbody tr")).toHaveLength(7);
			expect(cells(t)).toHaveLength(0);
		}
		expect(head("land").getAttribute("aria-expanded")).toBe("false");
		click(head("crop"));
		expect(head("crop").getAttribute("aria-expanded")).toBe("false");
		expect(cells("crop")).toHaveLength(7);
	});

	it("a tab click opens its layer too", async () => {
		await mountSection();
		click(document.querySelector("#weeds-tab-land") as Element);
		await until(() => head("land").getAttribute("aria-expanded") === "true");
		expect(layer("land").querySelectorAll(".rows tbody tr")).toHaveLength(7);
	});
});

describe("a clicked cell", () => {
	it("opens its layer and marks its own row, in the first layer and in the last", async () => {
		await mountSection();
		click(cells("projects")[1]);
		await until(() => litRows().length === 1);
		expect(litRows()).toEqual(["ProjectTable.two"]);
		expect(head("projects").getAttribute("aria-expanded")).toBe("true");
		click(cells("sources")[2]);
		await until(() => litRows().includes("SourceTable.three"));
		expect(litRows()).toEqual(["SourceTable.three"]);
	});

	it("keeps that row marked through a scroll it caused, and lets go when the reader scrolls on", async () => {
		await mountSection();
		click(cells("crop")[0]);
		await until(() => litRows().length === 1);
		window.dispatchEvent(new Event("scroll"));
		await new Promise((r) => setTimeout(r, 50));
		expect(litRows()).toEqual(["CropTable.one"]);
		window.dispatchEvent(new Event("wheel"));
		await until(() => litRows().join() !== "CropTable.one");
		expect(litRows()).not.toContain("CropTable.one");
	});
});

describe("the All and Missing switch", () => {
	const switchButtons = () => [...document.querySelectorAll<HTMLButtonElement>(".switch button")];

	it("counts every attribute and every missing one across the seven layers", async () => {
		await mountSection();
		await until(() => switchButtons().length === 2);
		const [all, missing] = switchButtons();
		expect(all.textContent).toContain("49");
		expect(missing.textContent).toContain("7");
	});

	it("Missing leaves only the dashed cells, and says so in a line where a layer has none", async () => {
		await mountSection();
		await until(() => switchButtons().length === 2);
		click(switchButtons()[1]);
		for (const t of WEEDS_TABLES) {
			expect(cells(t)).toHaveLength(1);
			expect(cells(t)[0].classList.contains("missing")).toBe(true);
		}
		click(switchButtons()[0]);
		expect(cells("crop")).toHaveLength(7);
	});
});

describe("the Data from chips", () => {
	it("a press dims what that platform does not fill, and a second press shows all", async () => {
		await mountSection();
		const chip = document.querySelector<HTMLButtonElement>('button[data-platform="Arbor Atlas"]') as HTMLButtonElement;
		click(chip);
		const dimmed = () => cells("land").slice(0, 3).map((c) => c.classList.contains("dim"));
		expect(dimmed()).toEqual([false, true, true]);
		click(chip);
		expect(dimmed()).toEqual([false, false, false]);
	});

	it("narrows an org's open Projects list to that platform's projects", async () => {
		await mountSection();
		click(head("projects"));
		const names = () => [...layer("projects").querySelectorAll(".weeds-table tbody tr")].map((r) => r.textContent ?? "");
		expect(names()).toHaveLength(3);
		click(document.querySelector('button[data-platform="Arbor Atlas"]') as Element);
		expect(names().map((t) => /p1|p3/.test(t))).toEqual([true, true]);
	});

	it("an org with more projects than it lists counts the rest, before and after a platform narrows the list", async () => {
		projectTotal = 9;
		await mountSection();
		click(head("projects"));
		const line = () => layer("projects").querySelector(".extra .count")?.textContent ?? "";
		expect(line()).toContain("6");
		click(document.querySelector('button[data-platform="Arbor Atlas"]') as Element);
		expect(line()).toContain("6");
	});
});

describe("the filter over every layer", () => {
	const input = () => document.querySelector<HTMLInputElement>(".bar-input") as HTMLInputElement;
	const type = (text: string) => {
		input().value = text;
		input().dispatchEvent(new Event("input", { bubbles: true }));
		flushSync();
	};
	const standing = () => WEEDS_TABLES.filter((t) => !layer(t).hidden);
	const status = () => document.querySelector("[role=status]")?.textContent?.trim() ?? "";
	const switchButtons = () => [...document.querySelectorAll<HTMLButtonElement>(".switch button")];
	const link = (kind: "clear" | "shut") => document.querySelector<HTMLButtonElement>(`.found [data-do="${kind}"]`);

	it("leaves the layers that hold a match and says how many of how many match", async () => {
		await mountSection();
		type("price");
		expect(standing()).toEqual(["crop", "planting"]);
		expect(status()).toContain("2");
		expect(status()).toContain("49");
		expect(status()).toContain("price");
	});

	it("matches the name as well as the value, in the open and shut layers alike", async () => {
		await mountSection();
		click(head("sources"));
		type("price");
		expect(standing()).toEqual(["crop", "planting"]);
		type("");
		expect(standing()).toEqual([...WEEDS_TABLES]);
	});

	it("shows nothing but the status line when nothing matches", async () => {
		await mountSection();
		type("zzzz");
		expect(standing()).toEqual([]);
		expect(status()).toContain("zzzz");
		expect(link("clear")).not.toBeNull();
	});

	it("Escape, the bar's clear button and the status line's link each clear the filter and return focus to the input", async () => {
		await mountSection();
		const away = document.querySelector<HTMLElement>(".switch button") as HTMLElement;
		const ways = [
			() => document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })),
			() => click(document.querySelector(".bar-clear") as Element),
			() => click(link("clear") as Element),
		];
		for (const clear of ways) {
			type("price");
			away.focus();
			clear();
			flushSync();
			expect(input().value).toBe("");
			expect(standing()).toEqual([...WEEDS_TABLES]);
			expect(document.activeElement).toBe(input());
		}
	});

	it("a dimmed tab still works: it clears the filter and opens its layer", async () => {
		await mountSection();
		type("price");
		const tab = document.querySelector<HTMLButtonElement>("#weeds-tab-land") as HTMLButtonElement;
		expect(tab.hasAttribute("data-off")).toBe(true);
		expect(document.querySelector("#weeds-tab-crop")?.hasAttribute("data-off")).toBe(false);
		click(tab);
		await until(() => head("land").getAttribute("aria-expanded") === "true");
		expect(input().value).toBe("");
		expect(standing()).toEqual([...WEEDS_TABLES]);
	});

	it("under Missing, counts only the missing attributes", async () => {
		await mountSection();
		click(switchButtons()[1]);
		type("unit");
		expect(standing().length).toBe(7);
		expect(status()).toMatch(/\b7\b.*\b7\b/);
		expect(status()).not.toContain("49");
	});

	it("Close all layers shuts every open layer and appears only while one is open", async () => {
		await mountSection();
		expect(link("shut")).toBeNull();
		click(head("crop"));
		click(head("land"));
		click(link("shut") as Element);
		for (const t of WEEDS_TABLES) expect(head(t).getAttribute("aria-expanded")).toBe("false");
		expect(link("shut")).toBeNull();
	});

	it("leaves out the project list while a filter is on, and brings it back", async () => {
		await mountSection();
		click(head("projects"));
		const list = () => layer("projects").querySelector(".weeds-table");
		expect(list()).not.toBeNull();
		type("value");
		expect(list()).toBeNull();
		type("");
		expect(list()).not.toBeNull();
	});

	it("the bar's button goes to the first match and submits nothing", async () => {
		const scrolled = vi.fn();
		await mountSection();
		vi.stubGlobal("scrollTo", scrolled);
		type("price");
		const submit = new Event("submit", { bubbles: true, cancelable: true });
		document.querySelector(".weeds-bar")?.dispatchEvent(submit);
		expect(submit.defaultPrevented).toBe(true);
		expect(scrolled).toHaveBeenCalled();
	});
});

describe("the layers from a keyboard and a reader", () => {
	it("names each layer in a heading that holds its toggle, and each open table by a caption", async () => {
		await mountSection();
		const headings = [...document.querySelectorAll(".layer h2")];
		expect(headings).toHaveLength(WEEDS_TABLES.length);
		for (const t of WEEDS_TABLES) expect(layer(t).querySelector("h2 > button[aria-expanded]")).toBe(head(t));
		click(head("crop"));
		expect(layer("crop").querySelector("table caption")?.textContent?.trim()).toBe(layer("crop").querySelector(".name")?.textContent?.trim());
	});

	it("says what changed through a live region that is always in the page", async () => {
		await mountSection();
		const region = document.querySelector("[role=status]");
		expect(region).not.toBeNull();
		expect(region?.textContent?.trim()).toBe("");
	});

	it("focus lands where the reader acted: the row for a cell, the header for a tab or a toggle", async () => {
		await mountSection();
		click(cells("land")[1]);
		await until(() => (document.activeElement as HTMLElement | null)?.tagName === "TR");
		expect((document.activeElement as HTMLElement).dataset.field).toBe("LandTable.two");

		click(document.querySelector("#weeds-tab-crop") as Element);
		await until(() => document.activeElement === head("crop"));
		expect(document.activeElement).toBe(head("crop"));

		head("sources").focus();
		click(head("sources"));
		await new Promise((r) => setTimeout(r, 20));
		expect(document.activeElement).toBe(head("sources"));
		click(head("sources"));
		await new Promise((r) => setTimeout(r, 20));
		expect(document.activeElement).toBe(head("sources"));
	});

	it("Close all layers hands focus to the layers", async () => {
		await mountSection();
		click(head("planting"));
		await until(() => document.activeElement === head("planting"));
		click(document.querySelector('.found [data-do="shut"]') as Element);
		await until(() => layer("projects").contains(document.activeElement));
		expect(layer("projects").contains(document.activeElement)).toBe(true);
	});

	it("a skip link before the tabs goes straight to the layers", async () => {
		await mountSection();
		const skip = document.querySelector<HTMLAnchorElement>("a.skip") as HTMLAnchorElement;
		expect(skip).not.toBeNull();
		expect(document.querySelector(".nav")?.compareDocumentPosition(skip)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
		click(skip);
		await until(() => document.activeElement === head("projects"));
		expect(document.activeElement).toBe(head("projects"));
	});
});
