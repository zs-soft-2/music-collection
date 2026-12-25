import { firstValueFrom } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import { Functions, httpsCallable } from '@angular/fire/functions';

import {
	SpotifyAlbumClient,
	SpotifyCredentialsMissingError,
} from './spotify-album.client';
import { SpotifyCredentialsStore } from './spotify-credentials.store';

jest.mock('@angular/fire/functions', () => ({
	Functions: class {},
	httpsCallable: jest.fn(),
}));

const CREDENTIALS = {
	clientId: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
	clientSecret: '0f9e8d7c6b5a49382716f5e4d3c2b1a0',
};

describe('SpotifyAlbumClient (AC-8)', () => {
	const callable = jest.fn();

	beforeEach(() => {
		localStorage.clear();
		callable.mockReset().mockResolvedValue({ data: { status: 'none' } });
		(httpsCallable as jest.Mock).mockReturnValue(callable);
		TestBed.configureTestingModule({
			providers: [{ provide: Functions, useValue: {} }],
		});
	});

	it('a tárolt kulcsot minden kérésre ráteszi', async () => {
		TestBed.inject(SpotifyCredentialsStore).save(CREDENTIALS);

		await firstValueFrom(
			TestBed.inject(SpotifyAlbumClient).match$({
				artist: 'Megadeth',
				name: 'Rust in Peace',
			})
		);

		expect(callable).toHaveBeenCalledWith({
			kind: 'match',
			artist: 'Megadeth',
			name: 'Rust in Peace',
			credentials: CREDENTIALS,
		});
	});

	it('az apply is a kulccsal megy', async () => {
		TestBed.inject(SpotifyCredentialsStore).save(CREDENTIALS);

		await firstValueFrom(
			TestBed.inject(SpotifyAlbumClient).apply$({
				albumUid: 'a1',
				spotifyAlbumId: 'x'.repeat(22),
				pairs: [],
			})
		);

		expect(callable).toHaveBeenCalledWith(
			expect.objectContaining({ kind: 'apply', credentials: CREDENTIALS })
		);
	});

	it('kulcs nélkül nem hívja a szervert, hanem külön hibát dob', async () => {
		await expect(
			firstValueFrom(
				TestBed.inject(SpotifyAlbumClient).match$({
					artist: 'Megadeth',
					name: 'Rust in Peace',
				})
			)
		).rejects.toBeInstanceOf(SpotifyCredentialsMissingError);
		expect(callable).not.toHaveBeenCalled();
	});
});
