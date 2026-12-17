import { describe, expect, it } from "vitest";
import { cellName, cellState, earnedShare, layerTotals, missingIn, recordsOf } from "./weedsLayers";

const a = (filled: number, pointsAwarded: number | null, pointsAvailable: number | null) => ({ filled, pointsAwarded, pointsAvailable });

describe("cellState", () => {
	it("is missing when no record fills it, whatever else the row says", () => {
		expect(cellState(a(0, 0, 10))).toBe("missing");
		expect(cellState(a(0, null, null))).toBe("missing");
	});

	it("is partial when it earns less than it offers, published when it earns all", () => {
		expect(cellState(a(3, 4, 10))).toBe("partial");
		expect(cellState(a(3, 10, 10))).toBe("published");
	});

	it("is unearned when records fill it and it earns nothing, never partial or published", () => {
		expect(cellState(a(3, 0, 10))).toBe("unearned");
		expect(cellState(a(3, 0, null))).toBe("published");
		expect(cellState(a(3, 0, 0))).toBe("published");
	});

	it("is published when filled and unscored", () => {
		expect(cellState(a(1, null, null))).toBe("published");
	});
});

describe("cellName", () => {
	const state = (filled: number, earned: number, avail: number) => cellName("Ends", a(filled, earned, avail));

	it("carries the attribute, its points, and a different word for each of the four states", () => {
		const names = [state(0, 0, 8), state(2, 0, 8), state(2, 4, 8), state(2, 8, 8)];
		for (const n of names) {
			expect(n).toContain("Ends");
			expect(n).toContain("8");
		}
		expect(new Set(names).size).toBe(4);
	});

	it("never rests on colour: published and missing are told apart by the name alone", () => {
		expect(state(0, 0, 8)).not.toBe(state(2, 8, 8));
	});
});

describe("earnedShare", () => {
	it("is the share earned, clamped, 0 with nothing on offer", () => {
		expect(earnedShare(a(1, 2, 8))).toBe(0.25);
		expect(earnedShare(a(1, 9, 8))).toBe(1);
		expect(earnedShare(a(1, 0, 0))).toBe(0);
		expect(earnedShare(a(1, null, null))).toBe(0);
	});
});

describe("the Missing switch's counts", () => {
	const layer = [a(2, 8, 8), a(0, 0, 4), a(1, 1, 4), a(0, 0, 4)];

	it("counts the attributes no record fills, and the ones some do", () => {
		expect(missingIn(layer)).toBe(2);
		expect(layerTotals(layer)).toEqual({ earned: 9, worth: 20, filled: 2 });
	});

	it("a layer with nothing filled misses all of its attributes", () => {
		const bare = [a(0, 0, 3), a(0, 0, 3)];
		expect(missingIn(bare)).toBe(bare.length);
		expect(layerTotals(bare).filled).toBe(0);
	});

	it("leaves unscored points out of both sums", () => {
		expect(layerTotals([a(1, null, null), a(1, 2, 3)])).toEqual({ earned: 2, worth: 3, filled: 2 });
	});
});

describe("recordsOf: the record's own noun, agreeing with its count", () => {
	const of = (field: string, records: number) => recordsOf({ field, records });

	it("leads with the count and changes its noun between one and many", () => {
		for (const field of ["ProjectTable.projectName", "LandTable.landName", "SourceTable.url"]) {
			expect(of(field, 1).startsWith("1")).toBe(true);
			expect(of(field, 4).startsWith("4")).toBe(true);
			expect(of(field, 1).replace(/^\d+/, "")).not.toBe(of(field, 4).replace(/^\d+/, ""));
		}
	});

	it("names a different noun for each record table", () => {
		const fields = ["ProjectTable", "CropTable", "PlantingTable", "LandTable", "PolygonTable", "SurveyTable", "MiscTable", "StakeholderTable", "OrganizationTable", "ClaimTable", "SourceTable"];
		const nouns = fields.map((f) => of(`${f}.x`, 2).replace(/^\d+/, ""));
		expect(new Set(nouns).size).toBe(fields.length);
	});
});
