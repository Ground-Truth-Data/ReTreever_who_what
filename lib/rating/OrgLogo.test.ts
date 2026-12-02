import { render } from "svelte/server";
import { describe, expect, it } from "vitest";
import OrgLogo from "./OrgLogo.svelte";
import { orgLogoPath } from "./orgLogoPath";
import { loadOrganization, type SearchResult } from "./resultLoad";

const endpoints = { organization: (k: string) => `/api/who/organizations/${k}` } as never;
const fail = ((s: number) => new Error(String(s))) as never;
const answer = (organization: object) => async (url: string) => {
	asked.push(url);
	return Response.json({ organization });
};
const asked: string[] = [];

describe("the organisation's logo tile", () => {
	it("draws the picture from the address it is given", () => {
		expect(render(OrgLogo, { props: { src: "/who/o-acme/logo", name: "Acme" } }).body).toContain('src="/who/o-acme/logo"');
	});
});

describe("the hero's tile address", () => {
	const whoOrg = (k: string) => `/who/${k}`;
	const record = (hasLogo?: boolean): SearchResult => ({ key: "o-acme", name: "Acme", rating: 40, scoreRunId: null, hasLogo });

	it("names the route for a held logo", () => {
		expect(orgLogoPath(record(true), whoOrg)).toBe("/who/o-acme/logo");
	});
	it("is none when none is held, unasked, or the host serves none", () => {
		expect(orgLogoPath(record(false), whoOrg)).toBeNull();
		expect(orgLogoPath(record(), whoOrg)).toBeNull();
		expect(orgLogoPath(record(true), undefined)).toBeNull();
		expect(orgLogoPath(null, whoOrg)).toBeNull();
	});
});

describe("loading an organisation", () => {
	it("asks whether a logo is held only when told to, and reports the answer", async () => {
		asked.length = 0;
		const row = { organizationKey: "o-acme", organizationName: "Acme", rating: 40, hasLogo: true };
		const plain = await loadOrganization(answer(row) as never, "o-acme", endpoints, fail);
		const withLogo = await loadOrganization(answer(row) as never, "o-acme", endpoints, fail, true);
		expect(asked[0]).not.toContain("hasLogo");
		expect(asked[1]).toContain("hasLogo");
		expect(plain.hasLogo).toBeUndefined();
		expect(withLogo.hasLogo).toBe(true);
	});
});
