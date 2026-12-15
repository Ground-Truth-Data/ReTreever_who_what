import { describe, expect, it } from "vitest";
import { headX, layerAt, layerPart, readingLine, rowAtLine } from "./weedsScroll";

const NAV = 80;
const WINDOW = 900;
const PAGE = 6000;

describe("readingLine", () => {
	it("sits under the tab strip while the page has more than a screen below", () => {
		expect(readingLine(NAV, 0, PAGE, WINDOW)).toBe(NAV + 160);
		expect(readingLine(NAV, 2000, PAGE, WINDOW)).toBe(NAV + 160);
	});

	it("slides to the window's foot as the page runs out, and rests there at the very bottom", () => {
		const end = PAGE - WINDOW;
		expect(readingLine(NAV, end, PAGE, WINDOW)).toBe(WINDOW);
		const mid = readingLine(NAV, end - 0.3 * WINDOW, PAGE, WINDOW);
		expect(mid).toBeGreaterThan(NAV + 160);
		expect(mid).toBeLessThan(WINDOW);
	});

	it("never moves up as the reader goes down", () => {
		let last = -Infinity;
		for (let y = 0; y <= PAGE - WINDOW; y += 50) {
			const line = readingLine(NAV, y, PAGE, WINDOW);
			expect(line).toBeGreaterThanOrEqual(last);
			last = line;
		}
	});
});

describe("layerAt: which of seven layers the reading line is in", () => {
	// Seven layers 400 tall with a 14 gap, the first starting at 300 under the window's top.
	const tops = (scrollY: number) => Array.from({ length: 7 }, (_, i) => 300 + i * 414 - scrollY);

	it("is the first layer at the top of the page", () => {
		expect(layerAt(tops(0), readingLine(NAV, 0, PAGE, WINDOW))).toBe(0);
	});

	it("is the layer whose top has risen past the line, in the middle", () => {
		const y = 1500;
		const line = readingLine(NAV, y, PAGE, WINDOW);
		const at = layerAt(tops(y), line);
		expect(tops(y)[at]).toBeLessThanOrEqual(line);
		if (at < 6) expect(tops(y)[at + 1]).toBeGreaterThan(line);
		expect(at).toBeGreaterThan(0);
		expect(at).toBeLessThan(6);
	});

	it("reaches the last layer at the very bottom, though its top never rises to the strip", () => {
		const y = PAGE - WINDOW;
		// The foot of the page: the last layer's top is 400 above the window's foot, near mid-screen.
		const foot = Array.from({ length: 7 }, (_, i) => WINDOW - 400 - (6 - i) * 414);
		expect(foot[6]).toBeGreaterThan(NAV + 160);
		expect(layerAt(foot, readingLine(NAV, y, PAGE, WINDOW))).toBe(6);
		expect(layerAt(foot, NAV + 160)).toBe(5);
	});

	it("holds the first when every layer is below the line", () => {
		expect(layerAt([500, 900], 100)).toBe(0);
	});
});

describe("layerPart", () => {
	it("runs 0 to 1 down the layer and clamps outside it", () => {
		expect(layerPart(100, 400, 100)).toBe(0);
		expect(layerPart(100, 400, 300)).toBe(0.5);
		expect(layerPart(100, 400, 500)).toBe(1);
		expect(layerPart(100, 400, 50)).toBe(0);
		expect(layerPart(100, 400, 900)).toBe(1);
	});
});

describe("rowAtLine", () => {
	it("is the first row whose foot is below the line, the last past them all, none without rows", () => {
		expect(rowAtLine([100, 200, 300], 150)).toBe(1);
		expect(rowAtLine([100, 200, 300], 50)).toBe(0);
		expect(rowAtLine([100, 200, 300], 999)).toBe(2);
		expect(rowAtLine([], 10)).toBe(-1);
	});
});

describe("headX", () => {
	it("sits on a tab's centre at a whole progress and between centres at a fraction", () => {
		expect(headX(0, [10, 30, 70])).toBe(10);
		expect(headX(1, [10, 30, 70])).toBe(30);
		expect(headX(1.5, [10, 30, 70])).toBe(50);
		expect(headX(9, [10, 30, 70])).toBe(70);
		expect(headX(0, [])).toBe(0);
	});
});
