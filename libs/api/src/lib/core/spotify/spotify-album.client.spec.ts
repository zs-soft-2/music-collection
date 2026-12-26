import { firstValueFrom } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import { Functions, httpsCallable } from '@angular/fire/functions';

import {
	SPOTIFY_ACCESS_TOKEN,
	SpotifyAccessMissingError,
} from './spotify-access';
import { SpotifyAlbumClient } from './spotify-album.client';

jest.mock('@angular/fire/functions', () => ({
	Functions: class {},
	httpsCallable: jest.fn(),
}));

const MATCH = { artist: 'Megadeth', name: 'Rust in Peace' };

describe('SpotifyAlbumClient (AC-8)', () => {
	const callable = jest.fn();

	function setup(token?: () => Promise<string>) {
		callable.mockReset().mockResolvedValue({ data: { status: 'none' } });
		(httpsCallable as jest.Mock).mockReturnValue(callable);
		TestBed.configureTestingModule({
			providers: [
				{ provide: Functions, useValue: {} },
				...(token
					? [{ provide: SPOTIFY_ACCESS_TOKEN, useValue: token }]
					: []),
			],
		});

		return TestBed.inject(SpotifyAlbumClient);
	}

	it('a felhasználó Spotify-kapcsolatának tokenjét teszi a kérésre', async () => {
		const client = setup(async () => 'user-token');

		await firstValueFrom(client.match$(MATCH));

		expect(callable).toHaveBeenCalledWith({
			kind: 'match',
			...MATCH,
			accessToken: 'user-token',
		});
	});

	it('az apply is a tokennel megy, és minden híváskor friss tokent kér', async () => {
		const token = jest
			.fn()
			.mockResolvedValueOnce('first')
			.mockResolvedValueOnce('second');
		const client = setup(token);
		const apply = {
			albumUid: 'a1',
			spotifyAlbumId: 'x'.repeat(22),
			pairs: [],
		};

		await firstValueFrom(client.apply$(apply));
		await firstValueFrom(client.apply$(apply));

		expect(callable).toHaveBeenNthCalledWith(
			1,
			expect.objectContaining({ kind: 'apply', accessToken: 'first' })
		);
		expect(callable).toHaveBeenNthCalledWith(
			2,
			expect.objectContaining({ accessToken: 'second' })
		);
	});

	it('kapcsolat nélkül nem hívja a szervert', async () => {
		const client = setup(async () => {
			throw new SpotifyAccessMissingError();
		});

		await expect(
			firstValueFrom(client.match$(MATCH))
		).rejects.toBeInstanceOf(SpotifyAccessMissingError);
		expect(callable).not.toHaveBeenCalled();
	});

	it('ha az app nem ad tokent, ugyanígy a hiányzó kapcsolat hibája jön', async () => {
		const client = setup();

		await expect(
			firstValueFrom(client.match$(MATCH))
		).rejects.toBeInstanceOf(SpotifyAccessMissingError);
		expect(callable).not.toHaveBeenCalled();
	});
});
