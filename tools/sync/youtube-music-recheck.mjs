/**
 * The write-time re-check of `backfill-youtube-music-ids.mjs` (#145).
 *
 * The backfill decides from the bundles, then writes. Between the two the
 * track can change: someone sets its public video on the track page, the
 * album form pairs it, binds it to a release or moves it to another album. A
 * move is written only if the document still holds what the decision was
 * made on: the same public video, no YouTube Music id yet, no release, and
 * the same album. Kept apart from the script so it can be checked without Firestore.
 */

const idOf = (value) =>
	typeof value === 'string' && value.trim() ? value.trim() : null;

/**
 * @param {Record<string, unknown> | undefined} data the track as read in the
 *   write transaction, `undefined` if it is gone
 * @param {{ videoId: string, albumUid: string }} move the backfill's
 *   decision for the track, with the album it was decided on
 * @returns {boolean} whether the move may still be written
 */
export function stillMovable(data, move) {
	if (!data) return false;

	return (
		idOf(data.youtubeVideoId) === move.videoId &&
		idOf(data.youtubeMusicVideoId) === null &&
		idOf(data.releaseUid) === null &&
		(idOf(data.albumUid) ?? '') === (idOf(move.albumUid) ?? '')
	);
}
