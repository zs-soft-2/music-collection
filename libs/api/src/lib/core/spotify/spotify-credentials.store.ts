import { Injectable, computed, signal } from '@angular/core';

import type { SpotifyCredentials } from '../../domain/music/external';

/** A böngészőben ezen a kulcson áll a felhasználó saját Spotify-kulcspárja. */
export const SPOTIFY_CREDENTIALS_STORAGE_KEY = 'mc.spotifyCredentials';

function read(): SpotifyCredentials | null {
	try {
		const raw = localStorage.getItem(SPOTIFY_CREDENTIALS_STORAGE_KEY);
		const value = raw
			? (JSON.parse(raw) as Partial<SpotifyCredentials>)
			: null;

		return typeof value?.clientId === 'string' &&
			typeof value.clientSecret === 'string' &&
			value.clientId &&
			value.clientSecret
			? { clientId: value.clientId, clientSecret: value.clientSecret }
			: null;
	} catch {
		// Sérült vagy elérhetetlen tároló: úgy tekintjük, hogy nincs kulcs.
		return null;
	}
}

/**
 * A felhasználó saját Spotify-appjának Client ID-ja és Client Secretje. Minden
 * felhasználó maga adja meg; csak ebben a böngészőben él (localStorage), a
 * szerver nem tárolja: minden `spotifyAlbum` hívással együtt megy el.
 */
@Injectable({ providedIn: 'root' })
export class SpotifyCredentialsStore {
	private readonly stored = signal<SpotifyCredentials | null>(read());

	public readonly credentials = this.stored.asReadonly();
	public readonly hasCredentials = computed(() => this.stored() !== null);

	/** Menti a (szóközöktől megtisztított) kulcsot; hamis, ha valamelyik üres. */
	public save(credentials: SpotifyCredentials): boolean {
		const clientId = credentials.clientId.trim();
		const clientSecret = credentials.clientSecret.trim();

		if (!clientId || !clientSecret) {
			return false;
		}

		const value = { clientId, clientSecret };

		try {
			localStorage.setItem(
				SPOTIFY_CREDENTIALS_STORAGE_KEY,
				JSON.stringify(value)
			);
		} catch {
			// A tároló tele vagy tiltott: a kulcs az oldal életére így is megmarad.
		}

		this.stored.set(value);

		return true;
	}

	public clear(): void {
		try {
			localStorage.removeItem(SPOTIFY_CREDENTIALS_STORAGE_KEY);
		} catch {
			// Nincs mit törölni.
		}

		this.stored.set(null);
	}
}
