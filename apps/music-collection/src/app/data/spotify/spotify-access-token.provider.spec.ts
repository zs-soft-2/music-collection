import { Injector } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
	SPOTIFY_ACCESS_TOKEN,
	SpotifyAccessMissingError,
} from '@music-collection/api';

import { SpotifyPlaybackEffect } from './spotify-playback.effect';
import { SpotifyNotConnectedError } from './spotify.model';
import { provideSpotifyAccessToken } from './spotify-access-token.provider';

describe('provideSpotifyAccessToken (AC-8)', () => {
	function token(accessToken: jest.Mock) {
		TestBed.configureTestingModule({
			providers: [
				provideSpotifyAccessToken(),
				{ provide: SpotifyPlaybackEffect, useValue: { accessToken } },
			],
		});

		return TestBed.inject(SPOTIFY_ACCESS_TOKEN);
	}

	it('a profilbeli Spotify-kapcsolat érvényes tokenjét adja', async () => {
		const accessToken = jest.fn().mockResolvedValue('user-token');

		await expect(token(accessToken)()).resolves.toBe('user-token');
		expect(TestBed.inject(Injector)).toBeTruthy();
	});

	it('ha nincs kapcsolat, az albumos hibát dobja', async () => {
		const accessToken = jest
			.fn()
			.mockRejectedValue(new SpotifyNotConnectedError());

		await expect(token(accessToken)()).rejects.toBeInstanceOf(
			SpotifyAccessMissingError
		);
	});

	it('más hibát változatlanul továbbad', async () => {
		const failure = new Error('hálózat');
		const accessToken = jest.fn().mockRejectedValue(failure);

		await expect(token(accessToken)()).rejects.toBe(failure);
	});
});
