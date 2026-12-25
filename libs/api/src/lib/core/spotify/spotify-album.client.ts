import { Observable, from, map } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';

import {
	SPOTIFY_ALBUM_FUNCTION,
	SpotifyAlbumRequest,
	SpotifyAlbumResponse,
	SpotifyApplyRequest,
	SpotifyMatchRequest,
} from '../../domain/music/external';

/**
 * The Spotify pairing of an album, through the `spotifyAlbum` callable.
 *
 * Spotify is not called from the browser: the app's client secret must stay on
 * the server, and the rate limit is counted per app. Unlike the Discogs
 * lookup there is no "miss answered by null" variant: a failed call must reach
 * the album form, which tells the admin what went wrong and lets them try
 * again.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyAlbumClient {
	private functions = inject(Functions);

	/** Looks the album up on Spotify; never writes. */
	public match$(
		request: Omit<SpotifyMatchRequest, 'kind'>
	): Observable<SpotifyAlbumResponse['match']> {
		return this.call$('match', { ...request, kind: 'match' });
	}

	/** Writes the confirmed song pairings; the server re-checks every one. */
	public apply$(
		request: Omit<SpotifyApplyRequest, 'kind'>
	): Observable<SpotifyAlbumResponse['apply']> {
		return this.call$('apply', { ...request, kind: 'apply' });
	}

	private call$<K extends SpotifyAlbumRequest['kind']>(
		_kind: K,
		request: Extract<SpotifyAlbumRequest, { kind: K }>
	): Observable<SpotifyAlbumResponse[K]> {
		const callable = httpsCallable<
			SpotifyAlbumRequest,
			SpotifyAlbumResponse[K]
		>(this.functions, SPOTIFY_ALBUM_FUNCTION);

		return from(callable(request)).pipe(map((result) => result.data));
	}
}
