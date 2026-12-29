import { getLocale } from "$parent/src/lib/paraglide/runtime";
import { m } from "$parent/src/lib/paraglide/messages";

/**
 * A rating, which is out of 100 and never a percent: "73.3" (fr "73,3") or "—". Coerces because Mapbox hands
 * properties back as strings. ReTreever_where's `whereTypes.ts` keeps a twin (a child cannot import another);
 * ReTreever's `pageMeta.test.ts` pins the two equal.
 */
export function formatTransparencyScore(score: unknown): string {
	const n = Number(score);
	if (!Number.isFinite(n)) return "—";
	// Rounded by toFixed first: Intl rounds a halfway hundredth the other way, and English must not move.
	const oneDecimal = new Intl.NumberFormat(getLocale(), { minimumFractionDigits: 1, maximumFractionDigits: 1, useGrouping: false });
	return oneDecimal.format(Number(n.toFixed(1)));
}

/** "73.3 out of 100" (fr "73,3 sur 100"), or "—": a rating as text and speech say it. */
export function formatRatingOutOf(score: unknown): string {
	const shown = formatTransparencyScore(score);
	return shown === "—" ? shown : m.ww_rating_out_of({ rating: shown });
}

/** The seven tables under a rating, in strip order. */
export const WEEDS_TABLES = [
	"projects",
	"crop",
	"planting",
	"land",
	"polymorphic",
	"stakeholders",
	"sources",
] as const;
export type WeedsTable = (typeof WEEDS_TABLES)[number];

/**
 * How a cell is drawn; the answer says, so the page never knows the schema. A `key` column is never drawn: it is what
 * opens a row; nor is `aside`, which rides in the cell of the column naming it: a `money` cell's currency, a `points`
 * cell's points available.
 */
export type WeedsKind = "text" | "number" | "date" | "link" | "score" | "key" | "money" | "points" | "aside" | "names";
/** `optional`: drawn only when a row has it, and never listed as not published. */
export type WeedsColumn = { key: string; label: string; kind: WeedsKind; aside?: string; optional?: true };
/** A species as the host names it: its scientific name is drawn small after the name, when it says something more. */
export type WeedsName = { name: string; scientific: string | null };
export type WeedsRow = Record<string, string | number | null | WeedsName[]>;
/** A column the table draws; `key` and `aside` ride along unseen. */
export const isDrawn = (c: WeedsColumn): boolean => c.kind !== "key" && c.kind !== "aside";
/**
 * An org's linked projects as the host lists them: the best few `rows`, and `total`, how many it has in all;
 * `filled` the drawn columns any project fills, the unlisted ones included.
 */
export type WeedsProjectList = {
	columns: WeedsColumn[];
	rows: WeedsRow[];
	filled: string[];
	total: number;
};

/**
 * One attribute the method offers on a weeds table, worked out by the host over every record in scope, in the
 * method's order. `field` is the scorer's own name (`PlantingTable.unitType`); `label` is the message key that names
 * it. The points are this attribute's share of the table's published line, so a table's attributes add up to its
 * tally line; null when the published run kept no per-field rows. `filled` of `records` fill it; `example` is the
 * first value one does, drawn by `kind` (a `money` or `number` example reads `unit` beside it), null when none does or
 * when it is `withheld`: filled, but never sent (a site's coordinates, a contact). `sources` name the platforms of the
 * records that fill it, in name order, withheld or not; empty when none fills it or its table carries no platform.
 */
export type WeedsAttribute = {
	field: string;
	label: string;
	kind: WeedsKind;
	pointsAwarded: number | null;
	pointsAvailable: number | null;
	filled: number;
	records: number;
	/** Only when some record filling this arrived after the score read its entity's records: how many. They are in no other count, and earn from the next scoring. */
	arrived?: number;
	sources: string[];
	/**
	 * Only on a table whose records hang off a project, where a project with no record of it still loses the points:
	 * how many of the scope's projects have a record that fills this, and how many projects the scope has.
	 */
	projectsFilled?: number;
	projects?: number;
	/** The method scores this table once per project and a further record can only add, so a blank record costs nothing. */
	scoredOnce?: true;
	/** Free text the method scores by how much it says: filled in every record can still earn only part of its points. */
	byLength?: true;
	/** Records no project owns (an organization, a species, a claim): they name no platform, and the method scores one once for each project it appears in. */
	shared?: true;
	/** A claim row of an organization that owns no plantings: a claim is weighed only against plantings it owns, so it earns nothing. */
	noPlantings?: true;
	example: WeedsRow[string];
	/** Set only when the table names `exampleFrom` and this example comes from another project. */
	elsewhere?: true;
	unit?: string | null;
	withheld?: true;
};

/**
 * One table's answer as attributes. `platforms` name the records' sources once, in name order; `mark` is a platform's
 * place, from 0, among every public platform, the same on every tab and page; `page` is the scope's own page on that platform, null when none is stored. `projects` is an org's Projects tab
 * only: the one table that lists records, its linked projects best first, capped.
 */
export type WeedsAttributes = {
	table: WeedsTable;
	attributes: WeedsAttribute[];
	platforms: { name: string; id: string; mark: number; page: string | null }[];
	/** The one project the table's examples are taken from where it fills them; absent on a project's own page, where every record is its own. */
	exampleFrom?: string;
	projects?: WeedsProjectList;
	/**
	 * The Stakeholders tab only: who does what, capped. `orgs` are the tab's organizations, most complete first, each
	 * with its roles in the reader's words (empty when no row names one) and `whoKey`, the key its rating page answers
	 * to, null when it has none. `claims` are their current claims, most complete first; `on` is an ISO date. `more`
	 * counts what each cap left out.
	 */
	named?: {
		orgs: { name: string; whoKey: string | null; roles: string[]; website: string | null; treesAYear: number | null }[];
		claims: { org: string; whoKey: string | null; trees: number | null; hectares: number | null; sites: number | null; on: string | null }[];
		more: { orgs: number; claims: number };
	};
	/**
	 * The Sites tab only: the lands in scope with a map shape, the largest mapped area first, then by name, capped.
	 * `outline` is the land's polygons merged, one ring per part, each ring open (its last point joins its first),
	 * in whole numbers in a 0–1000 box, y down, aspect kept and centred. `hectares` is the mapped area, null when
	 * a polygon has none. `where` is the land's path word for `routes.whereLand`, null when Where would not open
	 * it. `unshaped` names a few lands with no shape; `more` counts what each cap left out.
	 */
	lands?: {
		shaped: { name: string; hectares: number | null; where: string | null; outline: [number, number][][] }[];
		unshaped: string[];
		more: { shaped: number; unshaped: number };
	};
};

/** One weeds table's points in a tally. */
export type TallyLine = { table: WeedsTable; awarded: number; available: number };

/** The host's `/score` answer: how a published score adds up, the seven tables in `WEEDS_TABLES` order, then an org's mean and claims. */
export type ScoreAnswer = {
	kind: "project" | "org";
	/** False → every number below is null and no tally is drawn. */
	scored: boolean;
	/** The published percentile, 0–100 to one decimal: the hero's number, where the ledger lands. */
	rating: number | null;
	/** The score the tables add up to, 0–100 to one decimal; for an org, after claims. */
	score: number | null;
	/** The stored totals, never recomputed. */
	pointsScored: number | null;
	pointsAvailable: number | null;
	/** Trees the record has published: a project's planting rows summed, an org's stored sum. Null when unknown. */
	planted: number | null;
	/** What the sticker under the number shows: trees, else hectares, else hectares mapped, else sites; null when none is above 0. `leftOut` counts the lands over a million hectares a hectare figure leaves out. */
	measure: { kind: "trees" | "hectares" | "hectaresMapped" | "sites"; value: number; leftOut: number } | null;
	/** Null when this row's breakdown did not reconcile with its stored points when the run froze: it is not drawn. */
	tables: TallyLine[] | null;
	/**
	 * An org's step from the tables to its number; `projects` is the N of "mean of N", 0 when nothing was broken down.
	 * `reviewed`: a reviewed claim is in the org's score; `ratio` is that claim step's multiplier, null without one.
	 */
	org?: {
		projects: number;
		mean: number | null;
		claimed: number | null;
		planted: number | null;
		undisclosed: number | null;
		reviewed: boolean;
		ratio: number | null;
		/**
		 * What the score counts: trees, ISO date it was made, the page it was made on (null when none is public); null when it counts no claim.
		 * `years` is set when the figure is yearly claims added up: each year or span with its trees and its own page, and no date or page for the sum.
		 */
		claim: { trees: number; at: string | null; page: string | null; years: { from: number; to: number; trees: number; page: string | null }[] | null } | null;
	};
	/**
	 * Where the score ranks in the published run; null when unranked. `group` is the role id the org was ranked in,
	 * "all" for a role too small to rank alone, null for a project (ranked among all projects). `peers` is the
	 * group's scores ascending, this record's included, no names; over 120 it is 120 evenly spaced quantiles.
	 */
	place: { rank: number; of: number; group: string | null; peers: number[] } | null;
	/** The published run the answer was read from; null before a first publish. */
	scoreRunId: string | null;
	/** When that run scored, ISO; null before a first publish. */
	scoredAt: string | null;
	/** Whether this row's breakdown reached its stored points when the run froze; null before a first publish. */
	reconciled: boolean | null;
};

/** A tally the page draws: a scored answer whose breakdown reconciled. */
export type ScoreTally = ScoreAnswer & { tables: TallyLine[] };

/** Who a reader says they are, in the feedback form's order; the host words each for the mail. */
export const FEEDBACK_ROLES = ["official", "organization", "researcher", "funder", "other"] as const;
export type FeedbackRole = (typeof FEEDBACK_ROLES)[number];

/** What the page posts to the host's feedback endpoint. `website` is the honeypot: a person leaves it empty. */
export type FeedbackBody = {
	message?: string;
	email?: string;
	role?: FeedbackRole;
	website?: string;
	url?: string;
	locale?: string;
	record?: { kind: "org" | "project"; key: string; name: string; rating: number | null; tab?: WeedsTable };
	report?: { errorId?: string; status: number };
};

/** The host's API surface; an absent endpoint skips the fetch. */
export type WhoWhatEndpoints = {
	organizations?: string;
	projects?: string;
	organization?: (key: string) => string;
	project?: (key: string) => string;
	/** Search hits: POST a landing; GET ?tab= answers the most viewed. Absent → nothing logged, no most-viewed rows. */
	searchHits?: string;
	/** One weeds table of a record. Absent → the weeds section does not render. */
	weeds?: (tab: "orgs" | "projects", key: string, table: WeedsTable) => string;
	/** How a record's score adds up. Absent → no tally beside the weeds. */
	score?: (tab: "orgs" | "projects", key: string) => string;
	/** POST a reader's feedback on the record (a `FeedbackBody`). Absent → no feedback line on the rating page. */
	feedback?: string;
	/** The address a reader can write to when a send fails; named in the copied message. */
	feedbackAddress?: string;
	/** Where the frame clips (the dog, the page animations) and their clips.json are served from. Absent → no clip plays. */
	clipRoot?: string;
	/** The dog's clips cut to its stage window and sized for a phone, with their own clips.json. Absent → phones crop clipRoot's frames. */
	stageClipRoot?: string;
	/** The dog's clips cut to its stage window at the window's own size, with their own clips.json. Absent → wider screens crop clipRoot's frames. */
	windowClipRoot?: string;
	/** The dog's walk on cut on past its stage window's right edge, native size, with its own clips.json. Absent → it walks in at the stage's edge. */
	reachClipRoot?: string;
	/** The same walk on at the phone stage's size. Absent → phones play reachClipRoot's. */
	reachPhoneClipRoot?: string;
};

// The host's `error`: a standalone child has no @sveltejs/kit to import it from.
// Required, so a host that forgets it fails to compile.
export type WhoWhatFail = (status: number, message: string) => never;

/** The host's URL map. Absent → the page renders without those links. */
export type WhoWhatRoutes = {
	who?: string;
	what?: string;
	/** The map, from the search and rating pages' globe. */
	whoMap?: string;
	whoOrg?: (key: string) => string;
	whatProject?: (key: string) => string;
	/** How one record's published score was built. Absent → no link to it. */
	whoOrgScore?: (key: string) => string;
	whatProjectScore?: (key: string) => string;
	/** An org's "show your rating" page. Absent → no link to it. */
	whoOrgBadge?: (key: string) => string;
	/** A land's page on the map, from its path word. Absent → no link to it. */
	whereLand?: (segment: string) => string;
};
