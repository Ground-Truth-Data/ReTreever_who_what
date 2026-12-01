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

const attr = (field: string, more: Partial<WeedsAttribute> = {}): WeedsAttribute => ({
	field,
	label: "ww_rating_column_unit",
	kind: "text",
	pointsAwarded: 0,
	pointsAvailable: 10,
	filled: 1,
	records: 2,
	sources: [],
	example: "x",
	...more,
});

const attributes = [
	attr("OrganizationTable.organizationName"),
	attr("OrganizationTable.website", { kind: "link", example: "https://ok.example/" }),
	attr("OrganizationTable.treeCapAnnualQty"),
];

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
	if (app) unmount(app);
	app = null;
	document.body.innerHTML = "";
});

function table(line: number | null = null) {
	const state = $state({ active: -1, line });
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(WeedsTable, {
		target,
		props: {
			attributes,
			get line() {
				return state.line;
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
	return { state, rows };
}

const key = (el: Element, k: string) => {
	el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
	flushSync();
};
const click = (el: Element) => {
	el.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
	flushSync();
};

describe("a tap picks a row", () => {
	it("a click on a row makes it the active row at once", () => {
		const { state, rows } = table();
		click(rows[2]);
		expect(state.active).toBe(2);
		expect(rows[2].classList.contains("active")).toBe(true);
		click(rows[0]);
		expect(state.active).toBe(0);
	});

	it("a click on a link inside a row leaves the active row where it was", () => {
		const { state, rows } = table();
		click(rows[0]);
		const link = rows[1].querySelector("a");
		expect(link).not.toBeNull();
		link?.addEventListener("click", (e) => e.preventDefault());
		click(link as Element);
		expect(state.active).toBe(0);
	});

	it("↑ and ↓ on a focused row move the active row, and stop at the ends", () => {
		const { state, rows } = table();
		key(rows[0], "ArrowDown");
		expect(state.active).toBe(1);
		key(rows[1], "ArrowDown");
		key(rows[2], "ArrowDown");
		expect(state.active).toBe(2);
		key(rows[2], "ArrowUp");
		expect(state.active).toBe(1);
		key(rows[1], "Enter");
		expect(state.active).toBe(1);
		// A step is from the row that has focus, wherever a scroll left the active one.
		click(rows[0]);
		key(rows[2], "ArrowUp");
		expect(state.active).toBe(1);
	});

	it("after a tap, the page's next scroll moves the active row again", () => {
		const { state, rows } = table(0);
		expect(state.active).toBe(0);
		click(rows[2]);
		expect(state.active).toBe(2);
		state.line = 0.5;
		flushSync();
		expect(state.active).toBe(1);
	});

	it("rows are reachable by keyboard: one tab stop, on the active row", () => {
		const { rows } = table();
		expect(rows.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
		click(rows[2]);
		expect(rows.map((r) => r.tabIndex)).toEqual([-1, -1, 0]);
	});
});
