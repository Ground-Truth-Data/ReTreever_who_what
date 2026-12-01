// @vitest-environment happy-dom
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
// Vitest resolves `svelte` to its server build, where mount() throws; this file needs the browser's.
vi.mock("svelte", () => import(join(dirname(createRequire(import.meta.url).resolve("svelte/package.json")), "src/index-client.js")));
const { flushSync, mount, unmount } = await import("svelte");
const { default: WeedsPanel } = await import("./WeedsPanel.svelte");
import type { WeedsAttribute, WeedsAttributes } from "../whoWhatTypes";

const attribute: WeedsAttribute = {
	field: "PolygonTable.geometry",
	label: "ww_rating_attr_shape",
	kind: "text",
	pointsAwarded: 6,
	pointsAvailable: 6,
	filled: 3,
	records: 3,
	sources: [],
	example: null,
	withheld: true,
};
const lands: NonNullable<WeedsAttributes["lands"]> = {
	shaped: [
		{ name: "Riverbank north reach", hectares: 42.6, where: "riverbank-north-reach-ab12cd34", outline: [[[0, 400], [1000, 380], [990, 620], [10, 600]]] },
		{ name: "Mill Creek paddock", hectares: 18.2, where: "mill-creek-paddock-ij90kl12", outline: [[[200, 100], [800, 80], [820, 900], [180, 920]]] },
	],
	unshaped: [],
	more: { shaped: 0, unshaped: 0 },
};

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
	if (app) unmount(app);
	app = null;
	document.body.innerHTML = "";
});

function open() {
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(WeedsPanel, { target, props: { attribute, table: "land", lands, whereLand: (s: string) => `/where/${s}` } });
	flushSync();
	return target;
}
const caption = (root: HTMLElement) => root.querySelector(".land-hero figcaption .land-name")?.textContent;
const goes = (root: HTMLElement) => root.querySelector(".land-go")?.getAttribute("href") ?? "";

describe("a small outline picks the land the big one shows", () => {
	it("by click", () => {
		const root = open();
		expect(caption(root)).toBe("Riverbank north reach");
		const thumbs = root.querySelectorAll<HTMLButtonElement>("button.land-thumb");
		thumbs[1].click();
		flushSync();
		expect(caption(root)).toBe("Mill Creek paddock");
		expect(goes(root)).toMatch(/\/where\/mill-creek-paddock-ij90kl12$/);
		expect(thumbs[1].getAttribute("aria-pressed")).toBe("true");
		expect(thumbs[0].getAttribute("aria-pressed")).toBe("false");
	});

	it("by keyboard: each is a button in the tab order, and Enter on one picks it", () => {
		const root = open();
		const thumbs = root.querySelectorAll<HTMLButtonElement>("button.land-thumb");
		expect([...thumbs].every((b) => b.tabIndex === 0 && b.type === "button")).toBe(true);
		thumbs[1].focus();
		// A native button turns Enter into a click; happy-dom does not, so the click stands in for it.
		thumbs[1].dispatchEvent(new MouseEvent("click", { bubbles: true }));
		flushSync();
		expect(caption(root)).toBe("Mill Creek paddock");
		expect(document.activeElement).toBe(thumbs[1]);
	});
});
