import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import WeedsPanel from "./WeedsPanel.svelte";
import type { WeedsAttribute, WeedsAttributes } from "../whoWhatTypes";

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
// An element's text, its inner tags dropped: the open-points figure sits in its own <b>.
const part = (out: string, cls: string) =>
	out.match(new RegExp(`<([a-z0-9]+) class="${cls}\\b[^"]*"[^>]*>([\\s\\S]*?)</\\1>`))?.[2].replace(/<[^>]*>/g, "") ?? null;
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
		// The figure is set apart from its words.
		expect(out).toMatch(/class="open-pts[^"]*">[^<]*<b[^>]*>108<\/b>/);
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

	it("an unfilled row's plural follows the whole points it shows", () => {
		const shown = (pointsAvailable: number) => part(html(attr({ pointsAwarded: 0, pointsAvailable, filled: 0, records: 4 })), "open-pts") ?? "";
		expect(shown(0.6)).toMatch(/\b1 point\b(?!s)/);
		expect(shown(2.4)).toMatch(/\b2 points\b/);
		expect(shown(0.4)).toMatch(/\b0 points\b/);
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

const named: NonNullable<WeedsAttributes["named"]> = {
	orgs: [
		{ name: "Riverbend Forest", whoKey: "p-riverbend", roles: ["Developer", "Landowner"], website: "https://riverbend.example/", treesAYear: 25000 },
		{ name: "Kijani Seedlings", whoKey: null, roles: [], website: null, treesAYear: null },
	],
	claims: [
		{ org: "Northwind Fund", whoKey: "p-northwind", trees: 120000, hectares: null, sites: null, on: "2025-03-14T00:00:00.000Z" },
		{ org: "Seedline", whoKey: null, trees: null, hectares: 85, sites: 3, on: null },
	],
	more: { orgs: 8, claims: 0 },
};
const whoOrg = (key: string) => `/who/${key}`;
const listed = (attribute: WeedsAttribute, list: WeedsAttributes["named"] = named) =>
	render(WeedsPanel, { props: { attribute, table: "stakeholders", named: list, whoOrg } }).body.replace(/<!--[\s\S]*?-->/g, "");
const listOf = (out: string) => out.match(/<dl class="named[\s\S]*?<\/dl>/)?.[0] ?? "";
const rowsOf = (out: string) => listOf(out).match(/<div class="row[\s\S]*?<\/div>/g) ?? [];
const filled = { filled: 1, records: 2, example: "x" };

describe("the Stakeholders rows list who does what", () => {
	it("a Role row lists each org with its role pills, and a pill saying none when it has no role", () => {
		const out = listed(attr({ field: "StakeholderTable.stakeholderCategory", ...filled }));
		const list = listOf(out);
		const orgs = list.match(/<li class="org[\s\S]*?<\/li>/g) ?? [];
		expect(orgs).toHaveLength(2);
		expect(orgs[0]).toContain("Riverbend Forest");
		expect(orgs[0]?.match(/class="role\b(?! miss)/g)).toHaveLength(2);
		expect(orgs[0]).toContain("Landowner");
		expect(orgs[1]).toContain("Kijani Seedlings");
		expect(orgs[1]?.match(/class="role miss/g)).toHaveLength(1);
		// The list replaces the row's single example.
		expect(out).not.toContain('class="value');
	});

	it("the Organization row lists the same orgs, counted with the ones past the cap", () => {
		const list = listOf(listed(attr({ field: "OrganizationTable.organizationName", ...filled })));
		expect(list.match(/<li class="org/g)).toHaveLength(2);
		expect(list).toMatch(/<dt[^>]*>[^<]*\b10\b/);
	});

	it("an org links to its rating page only when it has a key", () => {
		const list = listOf(listed(attr({ field: "OrganizationTable.organizationName", ...filled })));
		expect(list).toMatch(/<a class="org-name[^"]*" href="[^"]*\/who\/p-riverbend">Riverbend Forest<\/a>/);
		expect(list).toMatch(/<span class="org-name[^"]*">Kijani Seedlings<\/span>/);
		const plain = render(WeedsPanel, { props: { attribute: attr({ field: "OrganizationTable.organizationName", ...filled }), table: "stakeholders", named } }).body;
		expect(plain).not.toMatch(/class="org-name[^"]*" href/);
	});

	it("a Website row gives each org its link, or says one did not publish one", () => {
		const rows = rowsOf(listed(attr({ field: "OrganizationTable.website", kind: "link", ...filled })));
		expect(rows).toHaveLength(2);
		expect(rows[0]).toContain('href="https://riverbend.example/"');
		expect(rows[1]).toContain("Kijani Seedlings");
		expect(rows[1]).toContain('class="unpublished');
		expect(rows[1]).not.toMatch(/<dd>[\s\S]*<a /);
	});

	it("a Trees a year row gives each org its number, or says it did not publish one", () => {
		const rows = rowsOf(listed(attr({ field: "OrganizationTable.treeCapAnnualQty", kind: "number", ...filled })));
		expect(rows[0]).toContain("25,000");
		expect(rows[1]).toContain('class="unpublished');
	});

	it("a claim row gives each claim its value by org", () => {
		const trees = rowsOf(listed(attr({ field: "ClaimTable.claimQty", kind: "number", ...filled })));
		expect(trees).toHaveLength(2);
		expect(trees[0]).toContain("Northwind Fund");
		expect(trees[0]).toContain("120,000");
		expect(trees[1]).toContain('class="unpublished');
		const ha = rowsOf(listed(attr({ field: "ClaimTable.claimHectares", kind: "number", ...filled })));
		expect(ha[0]).toContain('class="unpublished');
		expect(ha[1]).toContain("85");
		const sites = rowsOf(listed(attr({ field: "ClaimTable.claimSites", kind: "number", ...filled })));
		expect(sites[1]).toMatch(/\b3\b/);
		const on = rowsOf(listed(attr({ field: "ClaimTable.claimDt", kind: "date", ...filled })));
		expect(on[0]).toContain("2025");
		expect(on[1]).toContain('class="unpublished');
	});

	it("past the cap it says how many more, and nothing when none are left out", () => {
		const orgs = listed(attr({ field: "OrganizationTable.website", kind: "link", ...filled }));
		expect(part(orgs, "more")).toMatch(/\b8\b/);
		expect(listed(attr({ field: "ClaimTable.claimQty", kind: "number", ...filled }))).not.toContain('class="more');
		expect(listed(attr({ field: "ClaimTable.claimQty", kind: "number", ...filled }), { ...named, more: { orgs: 0, claims: 1866 } })).toMatch(/class="more[^"]*">[^<]*1,866/);
	});

	it("a scope with no claims draws no claim list", () => {
		const out = listed(attr({ field: "ClaimTable.claimQty", kind: "number", filled: 0, records: 0 }), { ...named, claims: [] });
		expect(out).not.toContain('class="named');
		expect(out).not.toContain('class="more');
	});

	it("withheld contact rows, other rows and other tabs list nothing", () => {
		expect(listed(attr({ field: "OrganizationTable.contactEmail", withheld: true, ...filled }))).not.toContain('class="named');
		expect(listed(attr({ field: "OrganizationTable.organizationDesc", ...filled }))).not.toContain('class="named');
		expect(html(attr({ field: "OrganizationTable.website", kind: "link", ...filled }))).not.toContain('class="named');
	});
});
