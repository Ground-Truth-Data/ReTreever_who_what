// @vitest-environment happy-dom
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
// Vitest resolves `svelte` to its server build, where mount() throws; this file needs the browser's.
vi.mock("svelte", () => import(join(dirname(createRequire(import.meta.url).resolve("svelte/package.json")), "src/index-client.js")));
const { flushSync, mount, unmount } = await import("svelte");
const { default: WeedsTable } = await import("./WeedsTable.svelte");
import type { WeedsAttribute } from "../whoWhatTypes";

// happy-dom leaves a table section's `rows` unset; the table measures its rows through it.
if (!("rows" in HTMLTableSectionElement.prototype) || !document.createElement("tbody").rows) {
	Object.defineProperty(HTMLTableSectionElement.prototype, "rows", {
		get(this: HTMLTableSectionElement) {
			return this.querySelectorAll(":scope > tr");
		},
	});
}

const attr = (field: string, filled: number, sources: string[]): WeedsAttribute => ({
	field,
	label: "ww_rating_column_unit",
	kind: "text",
	pointsAwarded: 0,
	pointsAvailable: 10,
	filled,
	records: 2,
	sources,
	example: "x",
});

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

function table() {
	const state = $state({ active: -1, only: null as string | null });
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(WeedsTable, {
		target,
		props: {
			attributes,
			get only() {
				return state.only;
			},
			get active() {
				return state.active;
			},
			set active(v: number) {
				state.active = v;
			},
		},
	});
	flushSync();
	const rows = [...target.querySelectorAll<HTMLTableRowElement>("tbody tr")];
	return { state, rows, target };
}
const dimmed = (rows: HTMLTableRowElement[]) => rows.filter((r) => r.classList.contains("dim")).map((r) => r.dataset.field);

describe("a pressed platform dims the rows it does not fill", () => {
	it("no platform pressed: no row is dimmed", () => {
		expect(dimmed(table().rows)).toEqual([]);
	});

	it("only the rows that platform fills stay lit; a row with no source dims for any platform", () => {
		const { state, rows } = table();
		state.only = "Rootbook";
		flushSync();
		expect(dimmed(rows)).toEqual(["LandTable.hectares", "LandTable.country", "OrganizationTable.website"]);
		state.only = "Arbor Atlas";
		flushSync();
		expect(dimmed(rows)).toEqual(["LandTable.country", "OrganizationTable.website"]);
		state.only = null;
		flushSync();
		expect(dimmed(rows)).toEqual([]);
	});

	it("a dimmed row can still be picked", () => {
		const { state, rows } = table();
		state.only = "Rootbook";
		flushSync();
		rows[3].dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
		flushSync();
		expect(state.active).toBe(3);
		expect(rows[3].classList.contains("dim")).toBe(true);
	});

	it("the table itself draws no mark", () => {
		const { state, target } = table();
		state.only = "Rootbook";
		flushSync();
		expect(target.querySelectorAll("svg")).toHaveLength(0);
	});
});
