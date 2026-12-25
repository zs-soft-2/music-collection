import { TestBed } from '@angular/core/testing';

import {
	SPOTIFY_CREDENTIALS_STORAGE_KEY,
	SpotifyCredentialsStore,
} from './spotify-credentials.store';

const CREDENTIALS = {
	clientId: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
	clientSecret: '0f9e8d7c6b5a49382716f5e4d3c2b1a0',
};

describe('SpotifyCredentialsStore (AC-8)', () => {
	beforeEach(() => {
		localStorage.clear();
		TestBed.configureTestingModule({});
	});

	it('nincs kulcs, amíg a felhasználó nem adott meg egyet', () => {
		const store = TestBed.inject(SpotifyCredentialsStore);

		expect(store.credentials()).toBeNull();
		expect(store.hasCredentials()).toBe(false);
	});

	it('a megadott kulcsot (szóközök nélkül) a böngészőben tárolja', () => {
		const store = TestBed.inject(SpotifyCredentialsStore);

		store.save({
			clientId: `  ${CREDENTIALS.clientId} `,
			clientSecret: ` ${CREDENTIALS.clientSecret}\n`,
		});

		expect(store.credentials()).toEqual(CREDENTIALS);
		expect(store.hasCredentials()).toBe(true);
		expect(
			JSON.parse(
				localStorage.getItem(SPOTIFY_CREDENTIALS_STORAGE_KEY) ?? 'null'
			)
		).toEqual(CREDENTIALS);
	});

	it('egy újraindítás (új példány) után is megvan', () => {
		TestBed.inject(SpotifyCredentialsStore).save(CREDENTIALS);
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({});

		expect(TestBed.inject(SpotifyCredentialsStore).credentials()).toEqual(
			CREDENTIALS
		);
	});

	it('az üres vagy félig kitöltött kulcsot nem menti', () => {
		const store = TestBed.inject(SpotifyCredentialsStore);

		expect(store.save({ clientId: '', clientSecret: 'x' })).toBe(false);
		expect(
			store.save({ clientId: CREDENTIALS.clientId, clientSecret: '  ' })
		).toBe(false);
		expect(store.credentials()).toBeNull();
		expect(
			localStorage.getItem(SPOTIFY_CREDENTIALS_STORAGE_KEY)
		).toBeNull();
	});

	it('a sérült tárolt értéket nem veszi kulcsnak', () => {
		localStorage.setItem(SPOTIFY_CREDENTIALS_STORAGE_KEY, '{nem json');

		expect(
			TestBed.inject(SpotifyCredentialsStore).credentials()
		).toBeNull();
	});

	it('a törlés kiveszi a kulcsot a böngészőből is', () => {
		const store = TestBed.inject(SpotifyCredentialsStore);

		store.save(CREDENTIALS);
		store.clear();

		expect(store.credentials()).toBeNull();
		expect(
			localStorage.getItem(SPOTIFY_CREDENTIALS_STORAGE_KEY)
		).toBeNull();
	});
});
