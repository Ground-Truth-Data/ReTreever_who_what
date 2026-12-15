/** Where the dig line's head sits: between the centres of the tabs either side of the progress, by its fraction. */
export function headX(progress: number, centres: readonly number[]): number {
	if (centres.length === 0) return 0;
	if (centres.length === 1) return centres[0];
	const i = Math.min(centres.length - 2, Math.max(0, Math.floor(progress)));
	const f = Math.min(1, Math.max(0, progress - i));
	return centres[i] + (centres[i + 1] - centres[i]) * f;
}

/**
 * The window y a layer counts as reached at: `gap` under the tab strip, sliding to the window's foot over the
 * last 60% of a screen of page, so the bottom layers, which never rise that high, still light.
 */
export function readingLine(navBottom: number, scrollY: number, scrollHeight: number, innerHeight: number, gap = 160): number {
	const base = navBottom + gap;
	const left = scrollHeight - scrollY - innerHeight;
	const t = Math.min(1, Math.max(0, 1 - left / (innerHeight * 0.6)));
	return base + t * (innerHeight - base);
}

/** The layer at the line: the last whose top is at or above it, the first when none is. `tops` are window y, in layer order. */
export function layerAt(tops: readonly number[], line: number): number {
	let at = 0;
	tops.forEach((top, i) => {
		if (top <= line) at = i;
	});
	return at;
}

/** How far the line is down a layer, 0 at its top to 1 at its foot. */
export function layerPart(top: number, height: number, line: number): number {
	return Math.min(1, Math.max(0, (line - top) / Math.max(1, height)));
}

/** The row at the line: the first whose foot is below it, the last when the line is past them all; -1 with no rows. `bottoms` are window y. */
export function rowAtLine(bottoms: readonly number[], line: number): number {
	if (bottoms.length === 0) return -1;
	const i = bottoms.findIndex((b) => b > line);
	return i === -1 ? bottoms.length - 1 : i;
}
