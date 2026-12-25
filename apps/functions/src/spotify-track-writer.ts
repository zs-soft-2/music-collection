/**
 * A `track.spotifyTrackId` írása a `spotifyAlbum` callable `apply` ágához
 * (#131). Egyetlen tranzakció: az írt dokumentum `stamp`-et kap, a `track`
 * feature pedig egyszer `touchCatalog`-ot, hogy a kliens-cache letöltse a
 * változást (constitution XVII). A tranzakción belül újra megnézi, hogy a
 * számnak még nincs-e azonosítója: egy párhuzamos írást nem ír felül.
 */

import type { Firestore } from 'firebase-admin/firestore';

import { stamp, touchCatalog } from './catalog-sync';
import type { SpotifySongWrite } from './spotify-album';

const TRACK_COLLECTION = 'track';

/** Visszaadja, hány számhoz került tényleg azonosító. */
export async function writeSpotifyTrackIds(
	database: Firestore,
	writes: SpotifySongWrite[]
): Promise<number> {
	if (writes.length === 0) return 0;

	return database.runTransaction(async (transaction) => {
		const refs = writes.map((write) =>
			database.collection(TRACK_COLLECTION).doc(write.trackUid)
		);
		const snapshots = await Promise.all(
			refs.map((ref) => transaction.get(ref))
		);
		let written = 0;

		snapshots.forEach((snapshot, at) => {
			const existing = snapshot.get('spotifyTrackId');

			if (
				!snapshot.exists ||
				(typeof existing === 'string' && existing.trim())
			) {
				return;
			}

			transaction.update(
				refs[at],
				stamp({ spotifyTrackId: writes[at].spotifyTrackId })
			);
			written += 1;
		});

		if (written > 0) {
			touchCatalog(database, transaction, [TRACK_COLLECTION]);
		}

		return written;
	});
}
