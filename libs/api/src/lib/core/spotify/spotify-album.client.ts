import { Observable, from, map, throwError } from 'rxjs';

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
import { SpotifyCredentialsStore } from './spotify-credentials.store';

/** A felhasználó még nem adta meg a saját Spotify-kulcsait. */
export class SpotifyCredentialsMissingError extends Error {
	public constructor() {
		super('The Spotify Client ID and Client Secret are not set.');
		this.name = 'SpotifyCredentialsMissingError';
	}
}

/**
 * The Spotify pairing of an album, through the `spotifyAlbum` callable.
 *
 * Spotify is not called from the browser (CORS, and the pairing writes through
 * the server). Every user brings their own Spotify app keys: they are read from
 * the `SpotifyCredentialsStore` and sent with each call; the server never keeps
 * them. Unlike the Discogs
 * lookup there is no "miss answered by null" variant: a failed call must reach
 * the album form, which tells the admin what went wrong and lets them try
 * again.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyAlbumClient {
	private functions = inject(Functions);
	private credentials = inject(SpotifyCredentialsStore);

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
		const credentials = this.credentials.credentials();

		if (!credentials) {
			return throwError(() => new SpotifyCredentialsMissingError());
		}

		const callable = httpsCallable<
			SpotifyAlbumCall,
			SpotifyAlbumResponse[K]
		>(this.functions, SPOTIFY_ALBUM_FUNCTION);

		return from(callable({ ...request, credentials })).pipe(
			map((result) => result.data)
		);
	}
}
