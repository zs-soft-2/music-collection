import { firstValueFrom, of, throwError } from 'rxjs';

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Firestore } from '@angular/fire/firestore';
import {
	DiscogsLookupClient,
	FirestoreSyncService,
	MusicBrainzClient,
	MusicBrainzUnavailableError,
	YoutubeLookupClient,
} from '@music-collection/api';
import { GenreEffect } from '@music-collection/domain/genre';

import { ArtistDataServiceImpl } from './artist-data.service.impl';

jest.mock('@angular/fire/firestore', () => ({
	...jest.requireActual('@angular/fire/firestore'),
	collection: (_firestore: unknown, path: string) => ({ path }),
}));

/**
 * #136: a MusicBrainz that cannot be reached is an artist it does not have.
 * Discogs answers in its place; only when it has nothing either does the load
 * fail — and then with MusicBrainzUnavailableError, never as "not found".
 */
describe('ArtistDataServiceImpl, Discogs-visszaesés elérhetetlen MusicBrainznál (#136)', () => {
	const query = { name: 'Opeth', country: null, styles: [] };
	const unreachable = new HttpErrorResponse({ status: 0 });
	const get$ = jest.fn();
	const lookupOrNull$ = jest.fn();

	function setup(discogs: 'hit' | 'miss') {
		// The failed MusicBrainz request is logged on purpose.
		jest.spyOn(console, 'warn').mockImplementation(() => undefined);
		get$.mockReset().mockReturnValue(throwError(() => unreachable));
		lookupOrNull$
			.mockReset()
			.mockImplementation((request: { kind: string }) => {
				if (discogs === 'miss') {
					return of(null);
				}

				switch (request.kind) {
					case 'artist-search':
						return of({
							candidates: [
								{
									discogsId: 245797,
									name: 'Opeth',
									thumbUrl: null,
								},
							],
						});
					case 'artist-profile':
						return of({
							profile: {
								discogsId: 245797,
								name: 'Opeth',
								description: 'Swedish band.',
								sites: [],
								imageUrl: null,
								styles: [],
								members: [],
							},
						});
					default:
						return of({
							albums: [
								{
									id: 122862,
									type: 'master',
									name: 'Orchid',
									year: 1995,
									thumbUrl: null,
									formats: ['Album'],
								},
							],
						});
				}
			});
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({
			providers: [
				ArtistDataServiceImpl,
				{ provide: Firestore, useValue: {} },
				{ provide: FirestoreSyncService, useValue: {} },
				{ provide: DiscogsLookupClient, useValue: { lookupOrNull$ } },
				{ provide: YoutubeLookupClient, useValue: {} },
				{ provide: MusicBrainzClient, useValue: { get$ } },
				{ provide: HttpClient, useValue: {} },
				{ provide: GenreEffect, useValue: { styles$: of([]) } },
			],
		});

		return TestBed.inject(ArtistDataServiceImpl);
	}

	it('AC-2: a profilt a Discogs adja, ha a MusicBrainz nem érhető el', async () => {
		const service = setup('hit');

		await expect(
			firstValueFrom(service.fetchExternalProfile$(query))
		).resolves.toMatchObject({
			name: 'Opeth',
			source: 'discogs',
			discogsArtistId: 245797,
		});
	});

	it('AC-2: az albumokat a Discogs adja, ha a MusicBrainz nem érhető el', async () => {
		const service = setup('hit');

		await expect(
			firstValueFrom(service.fetchExternalAlbums$(query))
		).resolves.toEqual([
			expect.objectContaining({ name: 'Orchid', source: 'discogs' }),
		]);
	});

	it('AC-2: a névtársválasztó a Discogs találatait kínálja, ha a MusicBrainz nem érhető el', async () => {
		const service = setup('hit');

		await expect(
			firstValueFrom(service.searchExternalArtists$(query))
		).resolves.toEqual([
			expect.objectContaining({
				name: 'Opeth',
				source: 'discogs',
				discogsArtistId: 245797,
			}),
		]);
	});

	it('AC-2: ha a Discogs sem talál semmit, MusicBrainzUnavailableError a vége', async () => {
		const service = setup('miss');

		await expect(
			firstValueFrom(service.fetchExternalProfile$(query))
		).rejects.toBeInstanceOf(MusicBrainzUnavailableError);
		await expect(
			firstValueFrom(service.fetchExternalAlbums$(query))
		).rejects.toBeInstanceOf(MusicBrainzUnavailableError);
		await expect(
			firstValueFrom(service.searchExternalArtists$(query))
		).rejects.toBeInstanceOf(MusicBrainzUnavailableError);
	});
});
