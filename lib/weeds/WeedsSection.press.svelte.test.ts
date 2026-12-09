// @vitest-environment happy-dom
import { flushSync, mount, unmount } from "svelte";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WeedsSection from "./WeedsSection.svelte";
import type { WeedsAttributes } from "../whoWhatTypes";

const platforms = [
	{ name: "Arbor Atlas", id: "a", mark: 0, page: null },
	{ name: "Rootbook", id: "r", mark: 1, page: null },
];
const row = (projectKey: string, platformId: string) => ({ projectName: `Project ${projectKey}`, projectKey, platformId, scoreProject: 0.5, scoredAt: "2026-01-01T00:00:00.000Z" });
const projects: WeedsAttributes = {
	table: "projects",
	attributes: [],
	platforms,
	projects: {
		columns: [
			{ key: "projectName", label: "Project", kind: "text" },
			{ key: "projectKey", label: "Key", kind: "key" },
			{ key: "platformId", label: "Platform", kind: "key" },
		],
		rows: [row("p1", "a"), row("p2", "r"), row("p3", "a")],
		filled: ["projectName"],
		total: 3,
		more: false,
	},
};

// This child's happy-dom gives a table section no `rows`, which WeedsProjects reads to measure its head.
const sectionRows = Object.getOwnPropertyDescriptor(HTMLTableSectionElement.prototype, "rows");
beforeEach(() => {
	Object.defineProperty(HTMLTableSectionElement.prototype, "rows", { configurable: true, get() { return (this as HTMLElement).querySelectorAll("tr"); } });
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

const shown = () => [...document.querySelectorAll("tbody tr")].map((r) => r.textContent ?? "");
const chip = (name: string) => document.querySelector<HTMLButtonElement>(`button[data-platform="${name}"]`) as HTMLButtonElement;
const until = async (ok: () => boolean) => {
	for (let i = 0; i < 100 && !ok(); i++) await new Promise((r) => setTimeout(r, 20));
	flushSync();
};

describe("the Projects tab's platform chips", () => {
	it("a press shows only that platform's projects, and a second press shows all", async () => {
		vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
		vi.stubGlobal("fetch", async () => new Response(JSON.stringify(projects)));
		const target = document.createElement("div");
		document.body.append(target);
		app = mount(WeedsSection, { target, props: { tab: "orgs", href: () => "/weeds" } });
		await until(() => shown().length === 3);
		expect(shown()).toHaveLength(3);
		chip("Arbor Atlas").click();
		flushSync();
		expect(shown().map((t) => /p1|p3/.test(t))).toEqual([true, true]);
		chip("Arbor Atlas").click();
		flushSync();
		expect(shown()).toHaveLength(3);
	});
});
