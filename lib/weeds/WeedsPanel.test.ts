import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import WeedsPanel from "./WeedsPanel.svelte";
import type { WeedsAttribute } from "../whoWhatTypes";

const attr = (more: Partial<WeedsAttribute>): WeedsAttribute => ({
	field: "OrganizationTable.website",
	label: "ww_rating_attr_website",
	kind: "text",
	pointsAwarded: 0,
	pointsAvailable: 40,
	filled: 0,
	records: 4,
	example: null,
	...more,
});

const html = (attribute: WeedsAttribute | undefined) =>
	render(WeedsPanel, { props: { attribute, table: "stakeholders" } }).body.replace(/<!--[\s\S]*?-->/g, "");
const part = (out: string, cls: string) => out.match(new RegExp(`<[a-z0-9]+ class="${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</`))?.[1] ?? null;
const count = (out: string, cls: string) => out.match(new RegExp(`class="cell\\b[^"]*\\b${cls}\\b`, "g"))?.length ?? 0;

describe("the weeds panel explains one attribute", () => {
	it("follows the row it is given", () => {
		expect(html(attr({}))).toContain('data-field="OrganizationTable.website"');
	});

	it("a partly filled attribute: its points, its filled of records, and the points still open", () => {
		const out = html(attr({ pointsAwarded: 993, pointsAvailable: 1101, filled: 3, records: 4, example: "Riverbend" }));
		expect(part(out, "awarded")).toBe("993");
		expect(part(out, "available")).toMatch(/1,101/);
		expect(part(out, "caption")).toMatch(/\b3\b[\s\S]*\b4\b/);
		expect(count(out, "on")).toBe(3);
		expect(out.match(/class="cell\b/g)).toHaveLength(4);
		// 1,101 − 993 = 108 open, and 1 of 4 records left it blank.
		const open = part(out, "open-pts");
		expect(open).toMatch(/\b108\b[\s\S]*\b1\b[\s\S]*\b4\b/);
		expect(out).toContain("Riverbend");
	});

	it("an attribute every record fills has nothing open", () => {
		const out = html(attr({ pointsAwarded: 40, pointsAvailable: 40, filled: 4, records: 4, example: "Riverbend" }));
		expect(out).toMatch(/class="open-pts full/);
		expect(part(out, "open-pts full")).not.toMatch(/\d/);
		expect(count(out, "on")).toBe(4);
	});

	it("an attribute no record fills says what it is worth, and shows no value", () => {
		const out = html(attr({ pointsAwarded: 0, pointsAvailable: 40, filled: 0, records: 4 }));
		expect(part(out, "open-pts")).toMatch(/\b40\b/);
		expect(out).not.toMatch(/class="open-pts full/);
		expect(count(out, "on")).toBe(0);
		expect(out).not.toContain('class="value');
	});

	it("a withheld attribute never draws its value, only how many records published it", () => {
		const out = html(attr({ field: "OrganizationTable.contactEmail", withheld: true, filled: 2, records: 4, pointsAwarded: 20, pointsAvailable: 40, example: "secret@example.org" }));
		expect(out).not.toContain("secret@example.org");
		expect(out).not.toContain('class="value');
		expect(out).toContain('class="note');
		expect(count(out, "hid")).toBe(2);
		expect(count(out, "on")).toBe(0);
		expect(part(out, "caption")).toMatch(/\b2\b[\s\S]*\b4\b/);
	});

	it("points a run never broke down read as a dash, with no open points", () => {
		const out = html(attr({ pointsAwarded: null, pointsAvailable: null, filled: 2, records: 4, example: "x" }));
		expect(part(out, "awarded")).toBe("—");
		expect(out).not.toContain('class="available');
		expect(out).not.toContain("open-pts");
		expect(part(out, "caption")).toMatch(/\b2\b[\s\S]*\b4\b/);
	});

	it("past two dozen records the cells give way to one bar", () => {
		const out = html(attr({ filled: 17, records: 61, pointsAwarded: 340, pointsAvailable: 1780 }));
		expect(out).not.toMatch(/class="cell\b/);
		expect(out).toMatch(/class="bar\b/);
		expect(part(out, "caption")).toMatch(/\b17\b[\s\S]*\b61\b/);
		expect(part(out, "open-pts")).toMatch(/1,440[\s\S]*\b44\b[\s\S]*\b61\b/);
	});

	it("a link is drawn whole, and only when it is http or https", () => {
		const safe = html(attr({ kind: "link", filled: 1, example: "https://www.ok.example/a/long/path" }));
		expect(safe).toContain('href="https://www.ok.example/a/long/path"');
		expect(safe).toContain(">https://www.ok.example/a/long/path</a>");
		expect(html(attr({ kind: "link", filled: 1, example: "javascript:alert(1)" }))).not.toMatch(/<a[\s>]/);
	});

	it("species names are drawn by name", () => {
		const out = html(attr({ field: "CropTable.speciesName", kind: "names", filled: 1, example: [{ name: "Cedar", scientific: "Cedrela odorata" }] }));
		expect(out).toContain("Cedar");
		expect(out).toContain("Cedrela odorata");
	});

	it("no row yet: no attribute is drawn", () => {
		const out = html(undefined);
		expect(out).not.toContain("data-field");
		expect(out).not.toContain('class="title');
	});
});
