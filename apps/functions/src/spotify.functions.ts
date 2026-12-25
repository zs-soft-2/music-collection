/**
 * A `spotifyAlbum` callable (#131): az album űrlap „Keresés a Spotifyon”
 * gombjának szerveroldala. A döntés és az ellenőrzések a tiszta
 * `spotify-album.ts`-ben vannak; ez a vékony burok csak a valódi függőségeket
 * köti be (jogosultság, Spotify kliens a secretekkel, a `track` gyűjtemény).
 *
 * Egyetlen function két fajtával (`match`, `apply`): minden új function 0,5
 * vCPU-t eszik a régió 20 vCPU-s kvótájából.
 */

import { logger } from 'firebase-functions/v2';
import { HttpsError, onCall } from 'firebase-functions/v2/https';

import { requireCaller } from './callable-caller';
import {
	database,
	spotifyClientId,
	spotifyClientSecret,
} from './functions-runtime';
import { createSpotifyClient, SpotifyFetch } from './spotify-client';
import {
	SpotifyAlbumDeps,
	TrackRecord,
	handleSpotifyAlbum,
	limitedSleep,
	mapSpotifyError,
} from './spotify-album';

/** Ennél hosszabb szünetet a hívás nem ül ki: a gomb nem várhat percekig. */
const MAX_SLEEP_MS = 5_000;

const TRACK_COLLECTION = 'track';

/** A `track` dokumentumok egy albumhoz, a párosításhoz szükséges mezőkkel. */
async function tracksOfAlbum(albumUid: string): Promise<TrackRecord[]> {
	const snapshot = await database()
		.collection(TRACK_COLLECTION)
		.where('albumUid', '==', albumUid)
		.get();

	return snapshot.docs.map((document) => {
		const data = document.data();

		return {
			uid: document.id,
			albumUid: String(data['albumUid'] ?? ''),
			releaseUid:
				typeof data['releaseUid'] === 'string' && data['releaseUid']
					? data['releaseUid']
					: null,
			index: Number(data['index']) || 0,
			name: String(data['name'] ?? ''),
			durationSec:
				typeof data['durationSec'] === 'number'
					? data['durationSec']
					: null,
			spotifyTrackId:
				typeof data['spotifyTrackId'] === 'string' &&
				data['spotifyTrackId'].trim()
					? data['spotifyTrackId'].trim()
					: null,
		};
	});
}

export const spotifyAlbum = onCall(
	{ secrets: [spotifyClientId, spotifyClientSecret] },
	async (request) => {
		const deps: SpotifyAlbumDeps = {
			requireCaller: (permission) => requireCaller(request, permission),
			spotify: createSpotifyClient({
				clientId: spotifyClientId.value(),
				clientSecret: spotifyClientSecret.value(),
				fetch: fetch as unknown as SpotifyFetch,
				sleep: limitedSleep(
					MAX_SLEEP_MS,
					(ms) => new Promise((resolve) => setTimeout(resolve, ms))
				),
			}),
			tracks: { ofAlbum: tracksOfAlbum },
			writer: {
				// A T027 köti be: tranzakcióban, `stamp` és `touchCatalog('track')` szerint.
				write: async () => {
					throw new Error('unimplemented');
				},
			},
		};

		try {
			return await handleSpotifyAlbum(request.data, deps);
		} catch (error) {
			// A jogosultság-hiba már HttpsError: változatlanul megy tovább.
			if (error instanceof HttpsError) throw error;

			const { code, message } = mapSpotifyError(error);

			// Csak a hiba fajtáját naplózzuk: se secret, se Spotify-üzenet.
			logger.warn('spotifyAlbum', {
				code,
				error: error instanceof Error ? error.name : typeof error,
			});

			throw new HttpsError(code, message);
		}
	}
);
