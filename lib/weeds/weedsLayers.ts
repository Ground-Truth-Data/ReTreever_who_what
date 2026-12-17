// What a layer says about its attributes: the state of each, the layer's own totals, and the noun its records go by.
import { m } from "$parent/src/lib/paraglide/messages";
import { formatShare, fullCount } from "./weedsFormat";
import type { WeedsAttribute } from "../whoWhatTypes";

export type CellState = "published" | "partial" | "unearned" | "missing";

/** Missing when no record fills it, unearned when records fill it and it earns nothing, partial when it earns less than it offers, published otherwise. */
export function cellState(a: Pick<WeedsAttribute, "filled" | "pointsAwarded" | "pointsAvailable">): CellState {
	if (a.filled === 0) return "missing";
	if (a.pointsAwarded === 0 && a.pointsAvailable !== null && a.pointsAvailable > 0) return "unearned";
	if (a.pointsAwarded !== null && a.pointsAvailable !== null && a.pointsAwarded < a.pointsAvailable) return "partial";
	return "published";
}

/** The share of its points a cell earned, 0–1; 0 where nothing is on offer. */
export function earnedShare(a: Pick<WeedsAttribute, "pointsAwarded" | "pointsAvailable">): number {
	if (a.pointsAwarded === null || a.pointsAvailable === null || a.pointsAvailable <= 0) return 0;
	return Math.min(1, a.pointsAwarded / a.pointsAvailable);
}

const STATE_WORDS: Record<CellState, () => string> = {
	published: m.ww_rating_weeds_state_published,
	partial: m.ww_rating_weeds_state_partial,
	unearned: m.ww_rating_weeds_state_unearned,
	missing: m.ww_rating_weeds_state_missing,
};

const points = (n: number | null) => (n === null ? "" : fullCount(n));

/** A cell's accessible name: its attribute, its state in words, and its points. */
export function cellName(name: string, a: Pick<WeedsAttribute, "filled" | "pointsAwarded" | "pointsAvailable">): string {
	return m.ww_rating_weeds_cell_label({
		name,
		state: STATE_WORDS[cellState(a)](),
		share: formatShare(a.pointsAwarded, a.pointsAvailable) ?? "",
		earned: points(a.pointsAwarded),
		available: points(a.pointsAvailable),
	});
}

const sum = (values: (number | null)[]) => values.reduce<number>((n, v) => (v === null ? n : n + v), 0);

/** A layer's points earned and on offer, and how many of its attributes some record fills. */
export function layerTotals(attributes: Pick<WeedsAttribute, "filled" | "pointsAwarded" | "pointsAvailable">[]) {
	return {
		earned: sum(attributes.map((a) => a.pointsAwarded)),
		worth: sum(attributes.map((a) => a.pointsAvailable)),
		filled: attributes.filter((a) => a.filled > 0).length,
	};
}

/** A layer with this many attributes or fewer shows its rows while shut. */
export const SMALL_LAYER = 6;

/** How many attributes no record fills. */
export const missingIn = (attributes: Pick<WeedsAttribute, "filled">[]) => attributes.filter((a) => a.filled === 0).length;

// Keyed by the record table a field belongs to, the part of `field` before the dot.
const NOUNS: Record<string, (inputs: { count: string; n: number }) => string> = {
	ProjectTable: m.ww_rating_panel_n_project,
	CropTable: m.ww_rating_panel_n_crop,
	SpeciesTable: m.ww_rating_panel_n_species,
	PlantingTable: m.ww_rating_panel_n_planting,
	LandTable: m.ww_rating_panel_n_land,
	PolygonTable: m.ww_rating_panel_n_polygon,
	SurveyTable: m.ww_rating_panel_n_survey,
	MiscTable: m.ww_rating_panel_n_misc,
	OrganizationTable: m.ww_rating_panel_n_organization,
	StakeholderTable: m.ww_rating_panel_n_stakeholder,
	ClaimTable: m.ww_rating_panel_n_claim,
	SourceTable: m.ww_rating_panel_n_source,
};

/** "4 organizations": the count with its record's own noun, agreeing with the count. */
export function recordsOf(a: Pick<WeedsAttribute, "field" | "records">): string {
	const noun = NOUNS[a.field.split(".")[0]];
	if (!noun) {
		console.error("weeds: no noun for", a.field);
		return "";
	}
	return noun({ count: fullCount(a.records), n: a.records });
}

type Outline = [number, number][][];

/** A land's rings as one path in a view tight to its points, padded 8%. */
export function shapeOf(outline: Outline) {
	const pts = outline.flat();
	const xs = pts.map((p) => p[0]);
	const ys = pts.map((p) => p[1]);
	const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
	// A land drawn as one box unit still needs a view to sit in.
	const pad = Math.max(x1 - x0, y1 - y0, 1) * 0.08;
	return {
		viewBox: `${x0 - pad} ${y0 - pad} ${x1 - x0 + 2 * pad} ${y1 - y0 + 2 * pad}`,
		d: outline.map((ring) => `M${ring.map(([x, y]) => `${x} ${y}`).join("L")}Z`).join(""),
	};
}
