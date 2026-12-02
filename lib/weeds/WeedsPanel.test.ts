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
	sources: [],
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
		expect(out).toMatch(/class="open-pts[^"]*"[^>]*>[^<]*<b[^>]*>108<\/b>/);
		expect(out).toContain("Riverbend");
	});

	// Which reason the open-points line gives, in the panel and in the phone strip alike.
	const why = (out: string) => [...out.matchAll(/class="(?:open-pts|gist-open)\b[^"]*"[^>]*data-why="([a-z]+)"/g)].map((x) => x[1]);
	// Every number the line prints after its points figure.
	const reasonNumbers = (out: string) => (part(out, "open-pts") ?? "").replace(/^[^:.]*/, "").match(/\d[\d,]*/g) ?? [];

	it("points open and some records blank: the line counts the blank records", () => {
		const out = html(attr({ pointsAwarded: 30, pointsAvailable: 40, filled: 3, records: 4, example: "x" }));
		expect(why(out)).toEqual(["blank", "blank"]);
		expect(reasonNumbers(out)).toEqual(["1", "4"]);
	});

	it("points open, no record blank and some projects publish none: the line counts those projects", () => {
		const out = html(attr({ field: "PolygonTable.geometry", pointsAwarded: 4600, pointsAvailable: 4800, filled: 23, records: 23, projectsFilled: 21, projects: 24, example: "x" }));
		expect(why(out)).toEqual(["projects", "projects"]);
		expect(reasonNumbers(out)).toEqual(["3", "24"]);
	});

	it("points open with nothing blank and no project without it: the points, and no reason", () => {
		for (const more of [{}, { projectsFilled: 24, projects: 24 }, { projectsFilled: 30, projects: 24 }] as Partial<WeedsAttribute>[]) {
			const out = html(attr({ pointsAwarded: 224, pointsAvailable: 240, filled: 24, records: 24, example: "x", ...more }));
			expect(why(out)).toEqual(["none", "none"]);
			expect(part(out, "open-pts")).toMatch(/\b16\b/);
			expect(reasonNumbers(out)).toEqual([]);
		}
	});

	it("blank records and projects without it: the larger count is the reason", () => {
		const both = { pointsAwarded: 100, pointsAvailable: 400, filled: 20, example: "x" };
		expect(why(html(attr({ ...both, records: 22, projectsFilled: 4, projects: 10 })))).toEqual(["projects", "projects"]);
		expect(why(html(attr({ ...both, records: 60, projectsFilled: 9, projects: 10 })))).toEqual(["blank", "blank"]);
	});

	it("a table scored once per project never blames a blank record", () => {
		const once = { field: "SourceTable.sourceCredit", scoredOnce: true as const, pointsAwarded: 100, pointsAvailable: 400, filled: 20, records: 60, example: "x" };
		expect(why(html(attr({ ...once, projectsFilled: 9, projects: 10 })))).toEqual(["projects", "projects"]);
		expect(why(html(attr({ ...once, projectsFilled: 10, projects: 10 })))).toEqual(["none", "none"]);
	});

	it("no reason ever counts zero", () => {
		const shapes: Partial<WeedsAttribute>[] = [
			{ filled: 4, records: 4 },
			{ filled: 4, records: 4, projectsFilled: 2, projects: 2 },
			{ filled: 4, records: 4, projectsFilled: 1, projects: 3 },
			{ filled: 2, records: 4, projectsFilled: 3, projects: 3 },
			{ filled: 2, records: 4, projectsFilled: 3, projects: 3, scoredOnce: true },
			{ filled: 9, records: 4 },
		];
		for (const shape of shapes) expect(reasonNumbers(html(attr({ pointsAwarded: 10, pointsAvailable: 40, example: "x", ...shape }))), JSON.stringify(shape)).not.toContain("0");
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

const lands: NonNullable<WeedsAttributes["lands"]> = {
	shaped: [
		{ name: "Riverbank north reach", hectares: 42.6, where: "riverbank-north-reach-ab12cd34", outline: [[[0, 400], [1000, 380], [990, 620], [10, 600]]] },
		{ name: "Heron islands", hectares: 9.4, where: null, outline: [[[100, 300], [400, 280], [380, 500]], [[600, 520], [900, 540], [760, 700]]] },
		{ name: "Scattered plots", hectares: null, where: "scattered-plots-ef56gh78", outline: [] },
	],
	unshaped: ["Lower terraces"],
	more: { shaped: 0, unshaped: 0 },
};
const whereLand = (segment: string) => `/where/${segment}`;
const sites = (attribute: WeedsAttribute, list: WeedsAttributes["lands"] = lands) =>
	render(WeedsPanel, { props: { attribute, table: "land", lands: list, whereLand } }).body.replace(/<!--[\s\S]*?-->/g, "");
const heroOf = (out: string) => out.match(/<figure class="land-hero[\s\S]*?<\/figure>/)?.[0] ?? "";
const LAND_ROWS = ["LandTable.landName", "LandTable.hectares", "PolygonTable.landName", "PolygonTable.geometry", "PolygonTable.hectaresCalc"];

describe("the Sites rows draw the land", () => {
	it("each row about a land's name, area or shape draws the largest land, named, with its area and its page on Where", () => {
		for (const field of LAND_ROWS) {
			const out = sites(attr({ field, kind: field.includes("ectares") ? "number" : "text", withheld: field === "PolygonTable.geometry" ? true : undefined, ...filled }));
			const hero = heroOf(out);
			expect(hero, field).toContain("Riverbank north reach");
			expect(hero, field).toMatch(/42\.6/);
			expect(hero, field).toMatch(/<a class="land-shape[^"]*" href="[^"]*\/where\/riverbank-north-reach-ab12cd34"[^>]*>[\s\S]*<path class="land-line/);
			expect(hero, field).toMatch(/<a class="land-go[^"]*" href="[^"]*\/where\/riverbank-north-reach-ab12cd34"/);
			// The land replaces the row's single example.
			expect(out, field).not.toContain('class="value');
		}
	});

	it("the Map shape row draws the outline instead of the private note", () => {
		const out = sites(attr({ field: "PolygonTable.geometry", withheld: true, ...filled }));
		expect(out).toContain('class="land-shape');
		expect(out).not.toContain('class="note');
	});

	it("a land in two parts draws both parts", () => {
		const out = sites(attr({ field: "PolygonTable.geometry", withheld: true, ...filled }), { ...lands, shaped: [lands.shaped[1]] });
		const d = heroOf(out).match(/<path class="land-line[^"]*"[^>]*\sd="([^"]+)"/)?.[1] ?? "";
		expect(d.match(/M/g)).toHaveLength(2);
		expect(d.match(/Z/g)).toHaveLength(2);
	});

	it("a small outline for each land, the shown one pressed, each a button", () => {
		const thumbs = sites(attr({ field: "LandTable.landName", ...filled })).match(/<button[^>]*class="land-thumb[\s\S]*?<\/button>/g) ?? [];
		expect(thumbs).toHaveLength(3);
		expect(thumbs[0]).toContain('aria-pressed="true"');
		expect(thumbs[1]).toContain('aria-pressed="false"');
		expect(thumbs[1]).toContain('aria-label="Heron islands"');
		expect(thumbs[1]?.match(/M/g)?.length).toBeGreaterThanOrEqual(2);
		// Too small to draw at this size: still a button that picks it, with no shape.
		expect(thumbs[2]).not.toContain("<svg");
	});

	it("a land Where would not open is drawn and named, never linked", () => {
		const hero = heroOf(sites(attr({ field: "LandTable.landName", ...filled }), { ...lands, shaped: [lands.shaped[1]] }));
		expect(hero).toContain("Heron islands");
		expect(hero).toContain('class="land-shape');
		expect(hero).toContain("<path");
		expect(hero).not.toMatch(/<a[\s>]/);
	});

	it("without the host's route to Where nothing is linked", () => {
		const out = render(WeedsPanel, { props: { attribute: attr({ field: "LandTable.landName", ...filled }), table: "land", lands } }).body;
		expect(heroOf(out)).toContain("Riverbank north reach");
		expect(heroOf(out)).not.toMatch(/<a[\s>]/);
	});

	it("a land too small to draw is still named and linked, with no shape", () => {
		const hero = heroOf(sites(attr({ field: "LandTable.landName", ...filled }), { ...lands, shaped: [lands.shaped[2]] }));
		expect(hero).toContain("Scattered plots");
		expect(hero).not.toContain('class="land-shape');
		expect(hero).toMatch(/<a class="land-go[^"]*" href="[^"]*\/where\/scattered-plots-ef56gh78"/);
		expect(hero).not.toContain('class="land-ha');
	});

	it("lands with no shape are named in one line", () => {
		const one = sites(attr({ field: "LandTable.landName", ...filled }));
		expect(part(one, "land-none")).toMatch(/^Lower terraces has no map shape yet\.$/);
		const three = sites(attr({ field: "LandTable.landName", ...filled }), { ...lands, unshaped: ["A", "B", "C"], more: { shaped: 0, unshaped: 4 } });
		expect(part(three, "land-none")).toMatch(/A, B, C\b[\s\S]*\b4\b/);
		expect(sites(attr({ field: "LandTable.landName", ...filled }), { ...lands, unshaped: [] })).not.toContain('class="land-none');
	});

	it("past the cap it says how many more lands there are", () => {
		expect(part(sites(attr({ field: "LandTable.landName", ...filled }), { ...lands, more: { shaped: 430, unshaped: 0 } }), "more")).toMatch(/\b430\b/);
		expect(sites(attr({ field: "LandTable.landName", ...filled }))).not.toContain('class="more');
	});

	it("other Sites rows, and every row without lands, draw no land", () => {
		expect(sites(attr({ field: "LandTable.landDesc", ...filled }))).not.toContain("land-hero");
		expect(sites(attr({ field: "SurveyTable.radius", kind: "number", ...filled }))).not.toContain("land-hero");
		const bare = render(WeedsPanel, { props: { attribute: attr({ field: "PolygonTable.geometry", withheld: true, ...filled }), table: "land" } }).body;
		expect(bare).not.toContain("land-hero");
		// Without lands the Map shape row is as it was: kept private.
		expect(part(bare, "note")).toMatch(/private/i);
	});
});

describe("the location rows say where they are", () => {
	const note = (field: string) => part(sites(attr({ field, withheld: true, ...filled })), "note");
	it("Latitude, Longitude and Centre point are on the map", () => {
		for (const field of ["LandTable.latitude", "LandTable.longitude", "PolygonTable.centroid"]) {
			expect(note(field), field).toBe("Shown on the map, not in this table.");
		}
	});

	it("Plot centre and contact rows stay private", () => {
		expect(note("SurveyTable.plotCenter")).toMatch(/private/i);
		expect(part(html(attr({ field: "OrganizationTable.contactEmail", withheld: true, ...filled })), "note")).toMatch(/private/i);
	});
});

describe("the panel names the platforms that fill the attribute", () => {
	const platforms = [
		{ name: "Arbor Atlas", mark: 0, page: null },
		{ name: "Rootbook", mark: 3, page: "https://rootbook.example/p/1" },
	];
	const out = (sources: string[]) =>
		render(WeedsPanel, { props: { attribute: attr({ filled: 2, example: "Riverbend", sources }), table: "stakeholders", platforms } }).body.replace(
			/<!--[\s\S]*?-->/g,
			"",
		);
	const named = (html: string) => [...html.matchAll(/<span class="source\b[^"]*"[^>]*>([\s\S]*?)<\/span>/g)].map((s) => s[1].replace(/<svg[\s\S]*?<\/svg>/g, "").trim());

	it("each by name, with its mark", () => {
		const html = out(["Arbor Atlas", "Rootbook"]);
		expect(html.match(/class="source\b[^"]*"[^>]*><svg/g)).toHaveLength(2);
	});

	it("only the ones that fill it", () => {
		expect(named(out(["Rootbook"]))).toEqual([]);
		expect(named(out(["Arbor Atlas"]))).toEqual(["Arbor Atlas"]);
	});

	it("a platform with a page is a link to it in a new tab; one without stays plain text", () => {
		const html = out(["Arbor Atlas", "Rootbook"]);
		const links = [...html.matchAll(/<a class="source\b[^"]*"([^>]*)>/g)].map((a) => a[1]);
		expect(links).toHaveLength(1);
		expect(links[0]).toContain('href="https://rootbook.example/p/1"');
		expect(links[0]).toContain('target="_blank"');
		expect(links[0]).toContain('rel="noopener"');
		expect(named(html)).toEqual(["Arbor Atlas"]);
	});

	it("a page that is not http or https is never a link", () => {
		const bad = [{ name: "Rootbook", mark: 3, page: "javascript:alert(1)" }];
		const html = render(WeedsPanel, { props: { attribute: attr({ filled: 2, example: "x", sources: ["Rootbook"] }), table: "stakeholders", platforms: bad } }).body;
		expect(html).not.toMatch(/<a class="source\b/);
	});

	it("an attribute with no source names none", () => {
		const html = out([]);
		expect(html).not.toMatch(/class="filled-by/);
		expect(named(html)).toEqual([]);
	});
});
