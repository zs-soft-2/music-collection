/**
 * How the groups of the grid view share a row.
 *
 * Grouped by artist, most groups are a record or two, and a group that starts
 * a row of its own leaves the rest of that row empty: a shelf of one-record
 * artists is mostly gaps. So a group takes as many columns as it has records
 * and the next one stands beside it — up to a full row, where it is the row.
 */

/**
 * The `grid-column` of a group of `count` records on a grid `columns` wide.
 *
 * Until the grid has been measured (`columns` is 0) every group is a row,
 * which is how the page was laid out before and is never wrong.
 */
export function groupSpan(count: number, columns: number): string {
	const records = Math.max(1, Math.floor(count) || 1);

	if (!(columns > 0) || records >= columns) {
		return '1 / -1';
	}

	return `span ${records}`;
}

/**
 * The number of columns in a computed `grid-template-columns`: the browser
 * reports the tracks it laid out one by one ("212px 212px 212px"), and
 * `none` for an element that is not a grid.
 */
export function countColumns(template: string | null | undefined): number {
	const tracks = String(template ?? '').trim();

	if (!tracks || tracks === 'none') {
		return 0;
	}

	// A named line ("[full-start]") stands between tracks without being one.
	return tracks
		.replace(/\[[^\]]*\]/g, ' ')
		.split(/\s+/)
		.filter(Boolean).length;
}
