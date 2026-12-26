import { InjectionToken } from '@angular/core';

/** The user has not connected a Spotify account (or the connection expired). */
export class SpotifyAccessMissingError extends Error {
	public constructor() {
		super('No Spotify connection: connect Spotify in the profile.');
		this.name = 'SpotifyAccessMissingError';
	}
}

/**
 * Gives a valid Spotify access token of the signed-in user, refreshed when
 * about to expire, or rejects with `SpotifyAccessMissingError`. The app
 * provides it from the Spotify connection of the profile; the album pairing
 * searches with that same connection, so nothing is asked twice.
 */
export const SPOTIFY_ACCESS_TOKEN = new InjectionToken<() => Promise<string>>(
	'SPOTIFY_ACCESS_TOKEN'
);
