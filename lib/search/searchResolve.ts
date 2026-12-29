import type { SearchListItem } from "./searchTypes";

export function normalizeQuery(raw: string): string {
	return raw.trim().toLowerCase().replace(/\s+/g, " ");
}

/** The key of the row whose name is the query, the picked row winning a duplicate-name tie; never a partial match. */
export function exactSearchKey(
	query: string,
	items: SearchListItem[],
	selected?: SearchListItem | null,
): string | null {
	const q = normalizeQuery(query);
	if (!q) return null;
	if (selected && normalizeQuery(selected.name) === q) return selected.key;
	return items.find((item) => normalizeQuery(item.name) === q)?.key ?? null;
}

/** Exact, else the one row containing the query; the rating page's search still takes a lone partial. */
export function resolveSearchKey(
	query: string,
	items: SearchListItem[],
	selected?: SearchListItem | null,
): string | null {
	const exact = exactSearchKey(query, items, selected);
	if (exact) return exact;
	const q = normalizeQuery(query);
	if (!q) return null;

	const partial = items.filter((item) =>
		normalizeQuery(item.name).includes(q),
	);
	return partial.length === 1 ? partial[0].key : null;
}
