import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import { m } from "$parent/src/lib/paraglide/messages";
import WeedsTable from "./WeedsTable.svelte";
import type { WeedsAttribute } from "../whoWhatTypes";

const attr = (field: string, more: Partial<WeedsAttribute>): WeedsAttribute => ({
	field,
	label: "ww_rating_column_unit",
	kind: "text",
	pointsAwarded: 0,
	pointsAvailable: 367,
	filled: 0,
	records: 367,
	sources: [],
	example: null,
	...more,
});

const attributes = [
	attr("PlantingTable.plantedQty", { label: "ww_rating_column_trees_planted", kind: "number", example: 15000, filled: 331, pointsAwarded: 993, pointsAvailable: 1101 }),
	attr("PlantingTable.unitType", {}),
	attr("PlantingTable.pricePerUnit", { label: "ww_rating_column_price_per_unit", kind: "money", example: 10.63, unit: "EUR", filled: 367, pointsAwarded: 734, pointsAvailable: 734 }),
	attr("LandTable.latitude", { label: "ww_rating_attr_latitude", withheld: true, filled: 4 }),
	attr("SourceTable.url", { label: "ww_rating_column_link", kind: "link", example: "javascript:alert(1)", filled: 1 }),
	attr("ProjectTable.projectEndDt", { label: "ww_rating_column_ends", kind: "date", pointsAwarded: null, pointsAvailable: null }),
];

const html = (props: { attributes: WeedsAttribute[]; lit?: string | null; only?: string | null }) =>
	render(WeedsTable, { props: { caption: "Planting", ...props } }).body.replace(/<!--[\s\S]*?-->/g, "");
const rowOf = (out: string, field: string) => out.match(new RegExp(`<tr[^>]*data-field="${field.replace(".", "\\.")}"[\\s\\S]*?</tr>`))?.[0] ?? "";

describe("an open layer's rows", () => {
	it("draws every attribute as a row, with its value and points", () => {
		const out = html({ attributes });
		expect(out.match(/<tr[^>]*data-field=/g)).toHaveLength(attributes.length);
		expect(rowOf(out, "PlantingTable.plantedQty")).toContain("15,000");
		expect(rowOf(out, "PlantingTable.plantedQty")).toMatch(/993[\s\S]*1,101/);
		expect(rowOf(out, "PlantingTable.pricePerUnit")).toContain("€10.63");
	});

	it("says how many records publish a value, with the record's own noun agreeing with the count", () => {
		const out = html({ attributes: [attr("LandTable.landName", { filled: 1, records: 1, example: "Ridge" }), attr("LandTable.hectares", { filled: 2, records: 3, example: 4 })] });
		const one = rowOf(out, "LandTable.landName").match(/class="count[^"]*">([^<]*)</)?.[1] ?? "";
		const many = rowOf(out, "LandTable.hectares").match(/class="count[^"]*">([^<]*)</)?.[1] ?? "";
		expect(one).toMatch(/\b1\b[\s\S]*\b1\b/);
		expect(many).toMatch(/\b2\b[\s\S]*\b3\b/);
		expect(one.replace(/\d+/g, "")).not.toBe(many.replace(/\d+/g, ""));
	});

	it("the count leads the row and the example follows it, marked as one", () => {
		const row = rowOf(html({ attributes }), "PlantingTable.plantedQty");
		expect(row.indexOf('class="count')).toBeGreaterThan(-1);
		expect(row.indexOf('class="count')).toBeLessThan(row.indexOf('class="eg'));
		expect(row).toMatch(/class="tag[^"]*">[^<]+</);
	});

	it("an example from another project is marked apart, and the layer names its project once", () => {
		const out = render(WeedsTable, { props: { caption: "Planting", from: "Dosso", attributes: [attr("LandTable.hectares", { filled: 2, records: 3, example: 4 }), attr("LandTable.landName", { filled: 2, records: 3, example: "Ridge", elsewhere: true })] } }).body.replace(/<!--[\s\S]*?-->/g, "");
		expect(out.match(/class="from[^"]*">[^<]*Dosso/g)).toHaveLength(1);
		const tag = (f: string) => rowOf(out, f).match(/class="tag[^"]*">([^<]*)</)?.[1];
		expect(tag("LandTable.landName")).not.toBe(tag("LandTable.hectares"));
	});

	it("an attribute no record fills is a dimmed row of its own, with none of its points", () => {
		const row = rowOf(html({ attributes }), "PlantingTable.unitType");
		expect(row).toMatch(/<tr[^>]*class="[^"]*\bnone\b/);
		expect(row).toMatch(/class="earned[^"]*">0%</);
		expect(row).not.toMatch(/<a /);
	});

	it("a withheld value is never drawn", () => {
		const out = html({ attributes: [attr("LandTable.latitude", { withheld: true, filled: 4, example: "49.2827" }), attr("SurveyTable.plotCenter", { withheld: true, filled: 2, example: "49.1,-123.2" })] });
		expect(out).not.toContain("49.2827");
		expect(out).not.toContain("49.1,-123.2");
		// What is shown on the map reads differently from what is kept private.
		const map = rowOf(out, "LandTable.latitude").match(/class="shown[^"]*">([^<]*)</)?.[1];
		const kept = rowOf(out, "SurveyTable.plotCenter").match(/class="shown[^"]*">([^<]*)</)?.[1];
		expect(map).toBeTruthy();
		expect(kept).toBeTruthy();
		expect(map).not.toBe(kept);
	});

	it("a link that is not http or https is text, never an anchor", () => {
		const row = rowOf(html({ attributes }), "SourceTable.url");
		expect(row).not.toContain("<a");
		expect(row).toContain("javascript:alert(1)");
		const safe = rowOf(html({ attributes: [attr("SourceTable.url", { kind: "link", example: "https://www.ok.example/a", filled: 1 })] }), "SourceTable.url");
		expect(safe).toContain('href="https://www.ok.example/a"');
		expect(safe).toContain("ok.example");
	});

	it("points a run never broke down read as a dash", () => {
		expect(rowOf(html({ attributes }), "ProjectTable.projectEndDt")).toMatch(/class="points[^"]*">\s*—/);
	});

	it("lights the one row it is given, and none before", () => {
		const lit = html({ attributes, lit: "PlantingTable.pricePerUnit" });
		expect(lit.match(/<tr[^>]*class="[^"]*\blit\b/g)).toHaveLength(1);
		expect(rowOf(lit, "PlantingTable.pricePerUnit")).toMatch(/\blit\b/);
		expect(html({ attributes })).not.toMatch(/<tr[^>]*class="[^"]*\blit\b/);
	});

	it("dims the rows a pressed platform does not fill", () => {
		const out = html({
			attributes: [attr("LandTable.landName", { filled: 1, sources: ["Arbor"] }), attr("LandTable.hectares", { filled: 1, sources: ["Rootbook"] }), attr("LandTable.country", {})],
			only: "Arbor",
		});
		expect(rowOf(out, "LandTable.landName")).not.toMatch(/\bdim\b/);
		expect(rowOf(out, "LandTable.hectares")).toMatch(/\bdim\b/);
		expect(rowOf(out, "LandTable.country")).toMatch(/\bdim\b/);
	});
});

describe("records that arrived after the score", () => {
	it("a row only they fill reads as waiting, not as unpublished", () => {
		const row = rowOf(html({ attributes: [attr("ClaimTable.claimQty", { arrived: 1 })] }), "ClaimTable.claimQty");
		expect(row).toContain(m.ww_rating_weeds_note_arrived({ count: "1", n: 1 }));
		expect(row).not.toContain(m.ww_rating_weeds_not_published());
	});

	it("a row some records already fill keeps its value and adds the waiting note", () => {
		const row = rowOf(html({ attributes: [attr("PlantingTable.plantedQty", { kind: "number", example: 15000, filled: 331, pointsAwarded: 993, pointsAvailable: 1101, arrived: 4 })] }), "PlantingTable.plantedQty");
		expect(row).toContain("15,000");
		expect(row).toContain(m.ww_rating_weeds_note_arrived({ count: "4", n: 4 }));
	});

	it("a row with nothing newer says nothing of it", () => {
		expect(rowOf(html({ attributes }), "PlantingTable.plantedQty")).not.toContain(m.ww_rating_weeds_note_arrived({ count: "1", n: 1 }));
	});
});

describe("a claim that earns nothing", () => {
	const claim = (more: Partial<WeedsAttribute>) =>
		rowOf(html({ attributes: [attr("ClaimTable.claimQty", { filled: 1, records: 1, example: 90, ...more })] }), "ClaimTable.claimQty");

	it("gives the reason when the organization owns no plantings", () => {
		const row = claim({ noPlantings: true });
		expect(row).toContain(m.ww_rating_weeds_note_no_plantings());
		expect(row).not.toContain(m.ww_rating_weeds_state_unearned());
	});

	it("keeps the plain note when it does own plantings", () => {
		const row = claim({});
		expect(row).toContain(m.ww_rating_weeds_state_unearned());
		expect(row).not.toContain(m.ww_rating_weeds_note_no_plantings());
	});

	it("says nothing of it once the claim earns points", () => {
		expect(claim({ noPlantings: true, pointsAwarded: 100 })).not.toContain(m.ww_rating_weeds_note_no_plantings());
	});
});
