import { afterEach, describe, expect, it, vi } from "vitest";
import { MIN_NAME_QUERY, loadMostViewed, loadOrgList, loadProjectList, orderRows } from "./searchLists";
import type { SearchListItem } from "./searchTypes";

const ENDPOINTS = { organizations: "/api/who/organizations", projects: "/api/what/projects" };

function fetchReturning(body: unknown, ok = true) {
	const fetch = vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => body }));
	return fetch as unknown as typeof globalThis.fetch & ReturnType<typeof vi.fn>;
}

afterEach(() => vi.restoreAllMocks());

describe("loadOrgList", () => {
	it("asks for the best rated first and names no columns or page size", async () => {
		const fetch = fetchReturning({ organizations: [] });
		await loadOrgList(fetch, ENDPOINTS);
		expect(fetch).toHaveBeenCalledTimes(1);
		const url = new URL(fetch.mock.calls[0][0] as string, "http://x");
		expect(url.pathname).toBe("/api/who/organizations");
		expect(Object.fromEntries(url.searchParams)).toEqual({ sort: "rating" });
	});

	it("asks the server for the panel's order; A–Z is the server's unsorted answer", async () => {
		const fetch = fetchReturning({ organizations: [] });
		await loadOrgList(fetch, ENDPOINTS, "", undefined, "rating");
		await loadOrgList(fetch, ENDPOINTS, "", undefined, "name");
		const sort = (n: number) => new URL(fetch.mock.calls[n][0] as string, "http://x").searchParams.get("sort");
		expect(sort(0)).toBe("rating");
		expect(sort(1)).toBeNull();
	});

	it("hands the bar's words to the server once they are long enough, and sends none for a blank or short bar", async () => {
		const fetch = fetchReturning({ organizations: [] });
		await loadOrgList(fetch, ENDPOINTS, "  eden & co ");
		await loadOrgList(fetch, ENDPOINTS, "   ");
		await loadOrgList(fetch, ENDPOINTS, "x".repeat(MIN_NAME_QUERY - 1));
		await loadOrgList(fetch, ENDPOINTS, "x".repeat(MIN_NAME_QUERY));
		const q = (n: number) => new URL(fetch.mock.calls[n][0] as string, "http://x").searchParams.get("q");
		expect([q(0), q(1), q(2), q(3)]).toEqual(["eden & co", null, null, "x".repeat(MIN_NAME_QUERY)]);
	});

	it("maps a row to key, name, hint and the 0–100 rating as sent; by rating, best first and unscored last", async () => {
		const fetch = fetchReturning({
			organizations: [
				{ organizationKey: "a", organizationName: "Aaranyak", primaryStakeholderCategoryName: "Developer", rating: 59.4 },
				{ organizationKey: "b", organizationName: "Bare", primaryStakeholderCategoryName: null, rating: null },
				{ organizationKey: "c", organizationName: "Canopy", primaryStakeholderCategoryName: "Funder", rating: 85.3 },
				{ organizationKey: "d", organizationName: "Dune", primaryStakeholderCategoryName: null, rating: 59.4 },
			],
		});
		const rows = await loadOrgList(fetch, ENDPOINTS, "", undefined, "rating");
		expect(rows).toEqual([
			{ key: "c", name: "Canopy", hint: "Funder", rating: 85.3 },
			{ key: "a", name: "Aaranyak", hint: "Developer", rating: 59.4 },
			{ key: "d", name: "Dune", hint: null, rating: 59.4 },
			{ key: "b", name: "Bare", hint: null, rating: null },
		]);
	});

	it("resolves to [] on a failed response and on a thrown fetch, never rejecting", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		await expect(loadOrgList(fetchReturning({}, false), ENDPOINTS)).resolves.toEqual([]);
		const throwing = vi.fn(async () => {
			throw new Error("offline");
		}) as unknown as typeof globalThis.fetch;
		await expect(loadOrgList(throwing, ENDPOINTS)).resolves.toEqual([]);
	});

	it("skips the fetch when the host has no organizations endpoint", async () => {
		const fetch = fetchReturning({ organizations: [] });
		await expect(loadOrgList(fetch, {})).resolves.toEqual([]);
		expect(fetch).not.toHaveBeenCalled();
	});
});

describe("a request its page aborted", () => {
	it("answers empty without an error in the console", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const leaving = new AbortController();
		leaving.abort();
		const fetch = vi.fn(async () => {
			throw new TypeError("Failed to fetch");
		}) as unknown as typeof globalThis.fetch;

		await expect(loadOrgList(fetch, ENDPOINTS, "", leaving.signal)).resolves.toEqual([]);
		await expect(loadProjectList(fetch, ENDPOINTS, "", leaving.signal)).resolves.toEqual([]);
		expect(error).not.toHaveBeenCalled();
	});
});

describe("loadProjectList", () => {
	it("asks for scored projects, best rated first, naming no columns and no page size", async () => {
		const fetch = fetchReturning({ projects: [] });
		await loadProjectList(fetch, ENDPOINTS, "mangrove");
		expect(fetch).toHaveBeenCalledTimes(1);
		const url = new URL(fetch.mock.calls[0][0] as string, "http://x");
		expect(url.pathname).toBe("/api/what/projects");
		expect(Object.fromEntries(url.searchParams)).toEqual({
			scored: "true",
			sort: "rating",
			q: "mangrove",
		});
	});

	it("sends no name search shorter than the API accepts", async () => {
		const fetch = fetchReturning({ projects: [] });
		await loadProjectList(fetch, ENDPOINTS, "x".repeat(MIN_NAME_QUERY - 1));
		await loadProjectList(fetch, ENDPOINTS, ` ${"x".repeat(MIN_NAME_QUERY - 1)} `);
		await loadProjectList(fetch, ENDPOINTS, "x".repeat(MIN_NAME_QUERY));
		const asked = fetch.mock.calls.map((c) => new URL(c[0] as string, "http://x").searchParams.get("q"));
		expect(asked).toEqual([null, null, "x".repeat(MIN_NAME_QUERY)]);
	});

	it("maps a row to key, name and rating, keeping the server's order", async () => {
		const fetch = fetchReturning({
			projects: [
				{ projectKey: "p1", projectName: "Waterways", rating: 55.7 },
				{ projectKey: "p2", projectName: "Commons", rating: 58.3 },
				{ projectKey: "p3", projectName: "Zero", rating: 0 },
			],
		});
		expect((await loadProjectList(fetch, ENDPOINTS, "", undefined, "name")).map((r) => r.key)).toEqual(["p1", "p2", "p3"]);
		expect((await loadProjectList(fetch, ENDPOINTS, "", undefined, "rating")).map((r) => r.key)).toEqual(["p2", "p1", "p3"]);
	});

	it("resolves to [] on a failed response", async () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		await expect(loadProjectList(fetchReturning({}, false), ENDPOINTS)).resolves.toEqual([]);
	});
});

describe("loadMostViewed", () => {
	it("asks the counter for the tab and keeps its order, keys and names", async () => {
		const fetch = fetchReturning({ tab: "orgs", hits: [{ key: "b", name: "Birch" }, { key: "a", name: "Alder" }] });
		expect(await loadMostViewed(fetch, { searchHits: "/api/search/hits" }, "orgs")).toEqual([
			{ key: "b", name: "Birch", rating: null },
			{ key: "a", name: "Alder", rating: null },
		]);
		expect(fetch.mock.calls[0][0]).toBe("/api/search/hits?tab=orgs");
	});

	it("asks nothing without the endpoint, and resolves to [] on a failed response", async () => {
		const fetch = fetchReturning({});
		expect(await loadMostViewed(fetch, {}, "projects")).toEqual([]);
		expect(fetch).not.toHaveBeenCalled();
		vi.spyOn(console, "error").mockImplementation(() => {});
		await expect(loadMostViewed(fetchReturning({}, false), { searchHits: "/x" }, "projects")).resolves.toEqual([]);
	});

	it("stays quiet when leaving the page aborts it", async () => {
		const error = vi.spyOn(console, "error").mockImplementation(() => {});
		const leaving = new AbortController();
		leaving.abort();
		const fetch = vi.fn(async () => {
			throw new TypeError("Failed to fetch");
		}) as unknown as typeof globalThis.fetch;
		await expect(loadMostViewed(fetch, { searchHits: "/x" }, "orgs", leaving.signal)).resolves.toEqual([]);
		expect(error).not.toHaveBeenCalled();
	});
});

describe("orderRows", () => {
	const row = (key: string, name: string, rating: number | null = null): SearchListItem => ({ key, name, rating });
	const rows = [row("1", "Big Canopy", 40), row("2", "Canada Trees", 90), row("3", "Can", null), row("4", "Pecan Grove", 70), row("5", "Oak", 10)];
	const keys = (rows: SearchListItem[]) => rows.map((r) => r.key);

	it("a typed query leads with the exact name, then names that start with it, then the rest", () => {
		expect(keys(orderRows(rows, "name", " CAN "))).toEqual(["3", "2", "1", "4"]);
	});

	it("the panel's order holds inside each match group", () => {
		expect(keys(orderRows(rows, "rating", "can"))).toEqual(["3", "2", "4", "1"]);
		expect(keys(orderRows(rows, "name", "can"))).toEqual(["3", "2", "1", "4"]);
	});

	it("an empty bar keeps every row in the panel's order", () => {
		expect(keys(orderRows(rows, "rating"))).toEqual(["2", "4", "1", "5", "3"]);
		expect(keys(orderRows(rows, "name"))).toEqual(["1", "3", "2", "5", "4"]);
	});
});
