// @vitest-environment happy-dom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WeedsSection from "./WeedsSection.svelte";
import { WEEDS_TABLES, type WeedsAttribute, type WeedsAttributes, type WeedsTable } from "../whoWhatTypes";

const platforms = [
	{ name: "Arbor Atlas", id: "a", mark: 0, page: null },
	{ name: "Rootbook", id: "r", mark: 1, page: null },
];
const attr = (field: string, filled: number, awarded: number, sources: string[] = []): WeedsAttribute => ({
	field,
	label: "ww_rating_column_unit",
	kind: "text",
	pointsAwarded: awarded,
	pointsAvailable: 10,
	filled,
	records: 2,
	sources,
	example: filled > 0 ? "a value" : null,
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
const answerFor = (table: WeedsTable): WeedsAttributes => ({
	table,
	attributes: [attr(`${RECORD[table]}.one`, 2, 10, ["Arbor Atlas"]), attr(`${RECORD[table]}.two`, 1, 4, ["Rootbook"]), attr(`${RECORD[table]}.three`, 0, 0)],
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
					total: 3,
					more: false,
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
			expect(cells(t)).toHaveLength(3);
			expect(head(t).getAttribute("aria-expanded")).toBe("false");
		}
		expect(document.querySelector("table")).toBeNull();
	});

	it("tells a cell's state in its accessible name, three different ways", async () => {
		await mountSection();
		const names = cells("land").map((c) => c.getAttribute("aria-label"));
		expect(new Set(names).size).toBe(3);
		expect(cells("land").map((c) => c.className.split(" ").filter((k) => ["published", "partial", "missing"].includes(k)).join())).toEqual(["published", "partial", "missing"]);
	});
});

describe("a layer's header", () => {
	it("opens its layer to a table and shuts it again, several layers at once", async () => {
		await mountSection();
		click(head("crop"));
		click(head("sources"));
		for (const t of ["crop", "sources"] as const) {
			expect(head(t).getAttribute("aria-expanded")).toBe("true");
			expect(layer(t).querySelectorAll(".rows tbody tr")).toHaveLength(3);
			expect(cells(t)).toHaveLength(0);
		}
		expect(head("land").getAttribute("aria-expanded")).toBe("false");
		click(head("crop"));
		expect(head("crop").getAttribute("aria-expanded")).toBe("false");
		expect(cells("crop")).toHaveLength(3);
	});

	it("a tab click opens its layer too", async () => {
		await mountSection();
		click(document.querySelector("#weeds-tab-land") as Element);
		await until(() => head("land").getAttribute("aria-expanded") === "true");
		expect(layer("land").querySelectorAll(".rows tbody tr")).toHaveLength(3);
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
		expect(all.textContent).toContain("21");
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
		expect(cells("crop")).toHaveLength(3);
	});
});

describe("the Data from chips", () => {
	it("a press dims what that platform does not fill, and a second press shows all", async () => {
		await mountSection();
		const chip = document.querySelector<HTMLButtonElement>('button[data-platform="Arbor Atlas"]') as HTMLButtonElement;
		click(chip);
		const dimmed = () => cells("land").map((c) => c.classList.contains("dim"));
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
});
