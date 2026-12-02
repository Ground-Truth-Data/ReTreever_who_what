import type { SearchResult } from "./resultLoad";

/** The host's address for a held organisation logo, or null when none is held or the host serves none. */
export const orgLogoPath = (record: SearchResult | null, whoOrg: ((key: string) => string) | undefined): string | null =>
	record?.hasLogo && whoOrg ? `${whoOrg(record.key)}/logo` : null;
