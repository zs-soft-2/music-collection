import { firstValueFrom, of, throwError } from 'rxjs';

import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Firestore } from '@angular/fire/firestore';
import {
	DiscogsLookupClient,
	FirestoreSyncService,
	MusicBrainzClient,
	SpotifyAlbumClient,
} from '@music-collection/api';
import { GenreEffect } from '@music-collection/domain/genre';

import { AlbumDataServiceImpl } from './album-data.service.impl';

jest.mock('@angular/fire/firestore', () => ({
	...jest.requireActual('@angular/fire/firestore'),
	collection: (_firestore: unknown, path: string) => ({ path }),
	doc: (_firestore: unknown, path: string, id?: string) => ({
		path: id ? `${path}/${id}` : path,
	}),
}));

describe('AlbumDataServiceImpl, Spotify ids (AC-5)', () => {
	const request = {
		albumUid: 'album-1',
		spotifyAlbumId: '6e7lWuSMdAFAf0MR1vNefK',
		pairs: [
			{ trackUid: 't1', spotifyTrackId: '6FzLpHkQLDJcXCfeaa9btJ' },
			{ trackUid: 't2', spotifyTrackId: '11dFghVXANMlKmJXsNCbNl' },
		],
	};
	const readFromServer = jest.fn().mockResolvedValue(undefined);
	const apply$ = jest.fn();

	function setup() {
		readFromServer.mockClear();
		apply$.mockReset().mockReturnValue(of({ written: 2, skipped: 0 }));
		TestBed.configureTestingModule({
			providers: [
				AlbumDataServiceImpl,
				{ provide: Firestore, useValue: {} },
				{ provide: FirestoreSyncService, useValue: { readFromServer } },
				{ provide: SpotifyAlbumClient, useValue: { apply$ } },
				{ provide: DiscogsLookupClient, useValue: {} },
				{ provide: MusicBrainzClient, useValue: {} },
				{ provide: HttpClient, useValue: {} },
				{ provide: GenreEffect, useValue: {} },
			],
		});

		return TestBed.inject(AlbumDataServiceImpl);
	}

	it('a mentés után a módosított számokat leolvassa a szerverről, hogy a helyi adat is frissüljön', async () => {
		const service = setup();

		await expect(
			firstValueFrom(service.applySpotifyTrackIds$(request))
		).resolves.toEqual({ written: 2, skipped: 0 });

		expect(readFromServer).toHaveBeenCalledWith([
			{ path: 'track/t1' },
			{ path: 'track/t2' },
		]);
	});

	it('a frissítés a mentés válasza után fut, nem előtte', async () => {
		const service = setup();
		const order: string[] = [];

		apply$.mockReturnValue(
			of({ written: 1, skipped: 0 }).pipe((source) => {
				order.push('apply');

				return source;
			})
		);
		readFromServer.mockImplementation(async () => {
			order.push('refresh');
		});

		await firstValueFrom(service.applySpotifyTrackIds$(request));

		expect(order).toEqual(['apply', 'refresh']);
	});

	it('ha a szerver nem írt semmit, nem olvas vissza', async () => {
		const service = setup();

		apply$.mockReturnValue(of({ written: 0, skipped: 2 }));
		await firstValueFrom(service.applySpotifyTrackIds$(request));

		expect(readFromServer).not.toHaveBeenCalled();
	});

	it('a sikertelen mentés hibáját változatlanul továbbadja, és nem olvas vissza', async () => {
		const service = setup();
		const failure = new Error('denied');

		apply$.mockReturnValue(throwError(() => failure));

		await expect(
			firstValueFrom(service.applySpotifyTrackIds$(request))
		).rejects.toBe(failure);
		expect(readFromServer).not.toHaveBeenCalled();
	});
});
