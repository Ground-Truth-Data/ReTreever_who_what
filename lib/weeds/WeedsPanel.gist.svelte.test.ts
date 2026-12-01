// @vitest-environment happy-dom
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
// Vitest resolves `svelte` to its server build, where mount() throws; this file needs the browser's.
vi.mock("svelte", () => import(join(dirname(createRequire(import.meta.url).resolve("svelte/package.json")), "src/index-client.js")));
const { flushSync, mount, unmount } = await import("svelte");
const { default: WeedsPanel } = await import("./WeedsPanel.svelte");
import type { WeedsAttribute, WeedsAttributes, WeedsTable } from "../whoWhatTypes";

const orgs: WeedsAttribute = {
	field: "OrganizationTable.organizationName",
	label: "ww_rating_attr_org_name",
	kind: "text",
	pointsAwarded: 30,
	pointsAvailable: 40,
	filled: 2,
	records: 3,
	sources: [],
	example: "Riverbend",
	withheld: false,
};
const named: NonNullable<WeedsAttributes["named"]> = {
	orgs: [
		{ name: "Riverbend Trust", whoKey: "riverbend", roles: ["planter"], website: null, treesAYear: null },
		{ name: "Mill Creek Co-op", whoKey: null, roles: [], website: null, treesAYear: null },
	],
	claims: [],
	more: { orgs: 0, claims: 0 },
};

let app: ReturnType<typeof mount> | null = null;
afterEach(() => {
	if (app) unmount(app);
	app = null;
	document.body.innerHTML = "";
});

function render(table: WeedsTable = "stakeholders") {
	const props = $state({ attribute: orgs as WeedsAttribute | undefined, table, named, whoOrg: (k: string) => `/who/${k}`, open: false });
	const target = document.createElement("div");
	document.body.append(target);
	app = mount(WeedsPanel, { target, props });
	flushSync();
	const gist = () => target.querySelector<HTMLButtonElement>("button.gist");
	const panel = () => target.querySelector(".weeds-panel") as HTMLElement;
	const tap = (el: HTMLElement | null) => {
		el?.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
		flushSync();
	};
	return { target, props, gist, panel, tap };
}

describe("on a phone the panel shows its gist and opens on a tap", () => {
	it("the strip is a button that opens and shuts, and aria-expanded follows", () => {
		const { props, gist, panel, tap } = render();
		const strip = gist();
		expect(strip?.type).toBe("button");
		expect(strip?.tabIndex).toBe(0);
		expect(strip?.getAttribute("aria-expanded")).toBe("false");
		expect(strip?.getAttribute("aria-controls")).toBe(panel().querySelector(".body")?.id);
		tap(strip);
		expect(strip?.getAttribute("aria-expanded")).toBe("true");
		expect(panel().classList.contains("open")).toBe(true);
		expect(props.open).toBe(true);
		tap(strip);
		expect(strip?.getAttribute("aria-expanded")).toBe("false");
		expect(props.open).toBe(false);
	});

	it("the control at the open panel's top shuts it and hands focus back to the strip", () => {
		const { gist, target, tap } = render();
		tap(gist());
		tap(target.querySelector<HTMLButtonElement>("button.shut"));
		expect(gist()?.getAttribute("aria-expanded")).toBe("false");
		expect(document.activeElement).toBe(gist());
	});

	it("a change of tab shuts it", () => {
		const { props, gist, tap } = render();
		tap(gist());
		expect(props.open).toBe(true);
		props.table = "land";
		flushSync();
		expect(props.open).toBe(false);
		expect(gist()?.getAttribute("aria-expanded")).toBe("false");
	});

	it("a link inside the open panel still opens, and the panel stays open", () => {
		const { gist, target, tap } = render();
		tap(gist());
		const link = target.querySelector<HTMLAnchorElement>(".named a.org-name");
		expect(link?.getAttribute("href")).toMatch(/\/who\/riverbend$/);
		const click = new MouseEvent("click", { bubbles: true, cancelable: true });
		// The browser would follow the link; happy-dom would too, so it is stopped here, after every handler has run.
		target.addEventListener("click", (e) => {
			expect(e.defaultPrevented).toBe(false);
			e.preventDefault();
		});
		link?.dispatchEvent(click);
		flushSync();
		expect(gist()?.getAttribute("aria-expanded")).toBe("true");
	});

	it("before the reader reaches a row there is nothing to open", () => {
		const { props, gist } = render();
		props.attribute = undefined;
		flushSync();
		expect(gist()).toBeNull();
	});
});
