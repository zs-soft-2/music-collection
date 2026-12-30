/**
 * A `track.youtubeMusicVideoId` írása a `youtubeLookup` callable `album-apply`
 * ágához (#138, #145); a nyilvános videóhoz (`youtubeVideoId`) nem nyúl.
 * Egyetlen tranzakció: az írt dokumentum `stamp`-et kap, a `track` feature
 * pedig egyszer `touchCatalog`-ot, hogy a kliens-cache letöltse a változást
 * (constitution XVII). A tranzakción belül újra megnézi, hogy a számnak még
 * nincs-e YouTube Music-azonosítója: egy párhuzamos írást nem ír felül.
 *
 * A `spotify-track-writer.ts` mintája, más mezővel; a kettő szándékosan külön
 * él, hogy a kiadott Spotify-író érintetlen maradjon.
 */

import type { Firestore } from 'firebase-admin/firestore';

import { stamp, touchCatalog } from './catalog-sync';
import type { YoutubeSongWrite } from './youtube-lookup';

const TRACK_COLLECTION = 'track';

/** Visszaadja, hány számhoz került tényleg YouTube Music-azonosító. */
export async function writeYoutubeTrackIds(
	database: Firestore,
	writes: YoutubeSongWrite[]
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
			const existing = snapshot.get('youtubeMusicVideoId');

			if (
				!snapshot.exists ||
				(typeof existing === 'string' && existing.trim())
			) {
				return;
			}

			transaction.update(
				refs[at],
				stamp({ youtubeMusicVideoId: writes[at].youtubeMusicVideoId })
			);
			written += 1;
		});

		if (written > 0) {
			touchCatalog(database, transaction, [TRACK_COLLECTION]);
		}

		return written;
	});
}
