import { Injector, Provider, inject } from '@angular/core';
import {
	SPOTIFY_ACCESS_TOKEN,
	SpotifyAccessMissingError,
} from '@music-collection/api';

/**
 * Az album Spotify-párosítása ugyanazzal a Spotify-kapcsolattal keres, amit a
 * felhasználó a profiljában már összekötött: innen jön a (szükség szerint
 * frissített) token, így semmit nem kell másodszor megadni. A lejátszó kódja
 * csak az első híváskor töltődik be, nem a fő csomagba.
 */
export function provideSpotifyAccessToken(): Provider {
	return {
		provide: SPOTIFY_ACCESS_TOKEN,
		useFactory: () => {
			const injector = inject(Injector);

			return async () => {
				const [
					{ SpotifyPlaybackEffect },
					{ SpotifyNotConnectedError },
				] = await Promise.all([
					import('./spotify-playback.effect'),
					import('./spotify.model'),
				]);

				try {
					return await injector
						.get(SpotifyPlaybackEffect)
						.accessToken();
				} catch (error) {
					throw error instanceof SpotifyNotConnectedError
						? new SpotifyAccessMissingError()
						: error;
				}
			};
		},
	};
}
