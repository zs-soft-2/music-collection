import { Observable, from, map, switchMap } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';

import {
	SPOTIFY_ALBUM_FUNCTION,
	SpotifyAlbumCall,
	SpotifyAlbumRequest,
	SpotifyAlbumResponse,
	SpotifyApplyRequest,
	SpotifyMatchRequest,
} from '../../domain/music/external';
import {
	SPOTIFY_ACCESS_TOKEN,
	SpotifyAccessMissingError,
} from './spotify-access';

/**
 * The Spotify pairing of an album, through the `spotifyAlbum` callable.
 *
 * Spotify is not called from the browser (the pairing writes through the
 * server). The call carries the access token of the user's own Spotify
 * connection (the one the profile already has), provided by the app through
 * `SPOTIFY_ACCESS_TOKEN`; the server uses it for that call only. Unlike the
 * Discogs
 * lookup there is no "miss answered by null" variant: a failed call must reach
 * the album form, which tells the admin what went wrong and lets them try
 * again.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyAlbumClient {
	private functions = inject(Functions);
	private accessToken = inject(SPOTIFY_ACCESS_TOKEN, { optional: true });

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

	private async token(): Promise<string> {
		if (!this.accessToken) {
			throw new SpotifyAccessMissingError();
		}

		return this.accessToken();
	}

	private call$<K extends SpotifyAlbumRequest['kind']>(
		_kind: K,
		request: Extract<SpotifyAlbumRequest, { kind: K }>
	): Observable<SpotifyAlbumResponse[K]> {
		const callable = httpsCallable<
			SpotifyAlbumCall,
			SpotifyAlbumResponse[K]
		>(this.functions, SPOTIFY_ALBUM_FUNCTION);

		return from(this.token()).pipe(
			switchMap((accessToken) =>
				from(callable({ ...request, accessToken }))
			),
			map((result) => result.data)
		);
	}
}
