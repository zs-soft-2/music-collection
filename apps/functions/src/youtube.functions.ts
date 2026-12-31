/**
 * A `youtubeLookup` callable (#138): az album, a szám és az előadó űrlapjának
 * YouTube-keresése. A döntés és az ellenőrzések a tiszta `youtube-lookup.ts`-ben
 * vannak; ez a vékony burok csak a valódi függőségeket köti be (jogosultság,
 * YouTube kliens a secrettel, a `track` gyűjtemény, az író).
 *
 * Egyetlen function három fajtával: minden új function 0,5 vCPU-t eszik a
 * régió 20 vCPU-s kvótájából.
 */

import { logger } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { requireCaller } from './callable-caller';
import { database, youtubeApiKey } from './functions-runtime';
import { createYoutubeClient, YoutubeFetch } from './youtube-client';
import {
	YoutubeLookupDeps,
	YoutubeTrackRecord,
	handleYoutubeLookup,
	mapYoutubeError,
	youtubeTrackRecordOf,
} from './youtube-lookup';
import {
	createYoutubeMusicAlbums,
	YoutubeMusicFetch,
} from './youtube-music-album';
import { writeYoutubeTrackIds } from './youtube-track-writer';

const TRACK_COLLECTION = 'track';

/** A `track` dokumentumok egy albumhoz, a párosításhoz szükséges mezőkkel. */
async function tracksOfAlbum(albumUid: string): Promise<YoutubeTrackRecord[]> {
	const snapshot = await database()
		.collection(TRACK_COLLECTION)
		.where('albumUid', '==', albumUid)
		.get();

	return snapshot.docs.map((document) =>
		youtubeTrackRecordOf(document.id, document.data())
	);
}

export const youtubeLookup = onCall(
	{ secrets: [youtubeApiKey] },
	async (request) => {
		const deps: YoutubeLookupDeps = {
			requireCaller: (permission) => requireCaller(request, permission),
			youtube: createYoutubeClient({
				apiKey: youtubeApiKey.value(),
				fetch: fetch as unknown as YoutubeFetch,
			}),
			tracks: { ofAlbum: tracksOfAlbum },
			writer: {
				write: (writes) => writeYoutubeTrackIds(database(), writes),
			},
			youtubeMusic: createYoutubeMusicAlbums(
				fetch as unknown as YoutubeMusicFetch
			),
		};

		try {
			return await handleYoutubeLookup(request.data, deps);
		} catch (error) {
			// A jogosultság-hiba már HttpsError: változatlanul megy tovább.
			if (error instanceof HttpsError) throw error;

			const { code, message } = mapYoutubeError(error);

			// Csak a hiba fajtáját naplózzuk: se kulcs, se YouTube-üzenet.
			logger.warn('youtubeLookup', {
				code,
				error: error instanceof Error ? error.name : typeof error,
			});

			throw new HttpsError(code, message);
		}
	}
);
