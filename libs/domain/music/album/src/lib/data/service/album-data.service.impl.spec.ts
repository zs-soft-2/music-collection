import { firstValueFrom, of, throwError } from 'rxjs';

import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Firestore } from '@angular/fire/firestore';
import {
	DiscogsLookupClient,
	FirestoreSyncService,
	MusicBrainzClient,
	MusicBrainzUnavailableError,
	SpotifyAlbumClient,
	YoutubeLookupClient,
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
				{ provide: YoutubeLookupClient, useValue: {} },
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

describe('AlbumDataServiceImpl, YouTube (#138, AC-1, AC-3, AC-4)', () => {
	const readFromServer = jest.fn().mockResolvedValue(undefined);
	const youtube = {
		match$: jest.fn(),
		apply$: jest.fn(),
		searchVideos$: jest.fn(),
	};
	const request = {
		albumUid: 'album-1',
		playlistId: 'OLAK5uy_kOrchidOrchidOrchidOrchidOrch',
		pairs: [{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' }],
	};

	function setup() {
		readFromServer.mockClear();
		Object.values(youtube).forEach((mock) => mock.mockReset());
		TestBed.configureTestingModule({
			providers: [
				AlbumDataServiceImpl,
				{ provide: Firestore, useValue: {} },
				{ provide: FirestoreSyncService, useValue: { readFromServer } },
				{ provide: SpotifyAlbumClient, useValue: {} },
				{ provide: YoutubeLookupClient, useValue: youtube },
				{ provide: DiscogsLookupClient, useValue: {} },
				{ provide: MusicBrainzClient, useValue: {} },
				{ provide: HttpClient, useValue: {} },
				{ provide: GenreEffect, useValue: {} },
			],
		});

		return TestBed.inject(AlbumDataServiceImpl);
	}

	it('a matchYoutube$ a kliens match$-ét hívja, és nem ír', async () => {
		const service = setup();
		const answer = {
			status: 'none',
			playlistId: null,
			candidates: [],
			songs: null,
		};

		youtube.match$.mockReturnValue(of(answer));

		await expect(
			firstValueFrom(
				service.matchYoutube$({ artist: 'Opeth', name: 'Orchid' })
			)
		).resolves.toBe(answer);
		expect(youtube.match$).toHaveBeenCalledWith({
			artist: 'Opeth',
			name: 'Orchid',
		});
		expect(readFromServer).not.toHaveBeenCalled();
	});

	it('az applyYoutubeTrackIds$ írás után visszaolvassa a számokat, írás nélkül nem', async () => {
		const service = setup();

		youtube.apply$.mockReturnValue(of({ written: 1, skipped: 0 }));
		await expect(
			firstValueFrom(service.applyYoutubeTrackIds$(request))
		).resolves.toEqual({ written: 1, skipped: 0 });
		expect(readFromServer).toHaveBeenCalledWith([{ path: 'track/t1' }]);

		readFromServer.mockClear();
		youtube.apply$.mockReturnValue(of({ written: 0, skipped: 1 }));
		await firstValueFrom(service.applyYoutubeTrackIds$(request));
		expect(readFromServer).not.toHaveBeenCalled();
	});

	it('ha az írás után a visszaolvasás bukik, az írás akkor is sikeresnek számít', async () => {
		const service = setup();

		jest.spyOn(console, 'error').mockImplementation(() => undefined);
		youtube.apply$.mockReturnValue(of({ written: 2, skipped: 0 }));
		readFromServer.mockRejectedValueOnce(new Error('offline'));

		await expect(
			firstValueFrom(service.applyYoutubeTrackIds$(request))
		).resolves.toEqual({ written: 2, skipped: 0 });
	});

	it('a searchYoutubeVideos$ az album céllal keres', async () => {
		const service = setup();

		youtube.searchVideos$.mockReturnValue(of({ videos: [] }));
		await firstValueFrom(
			service.searchYoutubeVideos$({ artist: 'Opeth', album: 'Orchid' })
		);
		expect(youtube.searchVideos$).toHaveBeenCalledWith({
			target: 'album',
			artist: 'Opeth',
			album: 'Orchid',
		});
	});
});

/**
 * #136: a MusicBrainz that cannot be reached is an album it does not have.
 * Discogs answers in its place; only when it has nothing either does the load
 * fail — and then with MusicBrainzUnavailableError, never as "not found".
 */
describe('AlbumDataServiceImpl, Discogs-visszaesés elérhetetlen MusicBrainznál (#136)', () => {
	const unreachable = new HttpErrorResponse({ status: 0 });
	const master = {
		masterId: 122862,
		name: 'Orchid',
		artistName: 'Opeth',
		year: 1995,
		styles: [],
		coverUrl: 'https://i.discogs.com/orchid.jpg',
		tracks: [
			{
				name: 'In Mist She Was Standing',
				position: '1',
				duration: '14:09',
			},
		],
	};
	const get$ = jest.fn();
	const lookupOrNull$ = jest.fn();

	function setup(discogs: 'hit' | 'miss') {
		// The failed MusicBrainz request is logged on purpose.
		jest.spyOn(console, 'warn').mockImplementation(() => undefined);
		get$.mockReset();
		lookupOrNull$
			.mockReset()
			.mockImplementation((request: { kind: string }) =>
				of(
					discogs === 'miss'
						? null
						: request.kind === 'master-search'
							? {
									candidates: [
										{
											masterId: master.masterId,
											name: master.name,
											artistName: master.artistName,
											year: master.year,
											thumbUrl: null,
										},
									],
								}
							: { profile: master }
				)
			);
		TestBed.resetTestingModule();
		TestBed.configureTestingModule({
			providers: [
				AlbumDataServiceImpl,
				{ provide: Firestore, useValue: {} },
				{ provide: FirestoreSyncService, useValue: {} },
				{ provide: SpotifyAlbumClient, useValue: {} },
				{ provide: YoutubeLookupClient, useValue: {} },
				{ provide: DiscogsLookupClient, useValue: { lookupOrNull$ } },
				{ provide: MusicBrainzClient, useValue: { get$ } },
				{ provide: HttpClient, useValue: {} },
				{ provide: GenreEffect, useValue: { styles$: of([]) } },
			],
		});

		return TestBed.inject(AlbumDataServiceImpl);
	}

	it('AC-1: ha a MusicBrainz nem érhető el, a profilt a Discogs adja', async () => {
		const service = setup('hit');
		get$.mockReturnValue(throwError(() => unreachable));

		const profile = await firstValueFrom(
			service.fetchExternalProfile$('Opeth', 'Orchid')
		);

		expect(profile).toMatchObject({
			name: 'Orchid',
			source: 'discogs',
			sourceUrl: 'https://www.discogs.com/master/122862',
			coverImageUrl: master.coverUrl,
		});
	});

	it('AC-1: ha a MusicBrainz nem érhető el, a számlistát a Discogs adja', async () => {
		const service = setup('hit');
		get$.mockReturnValue(throwError(() => unreachable));

		const tracks = await firstValueFrom(
			service.fetchExternalTracks$('Opeth', 'Orchid')
		);

		expect(tracks?.source).toBe('discogs');
		expect(tracks?.tracks).toEqual([
			expect.objectContaining({ name: 'In Mist She Was Standing' }),
		]);
	});

	it('AC-2: ha a Discogs sem talál semmit, MusicBrainzUnavailableError a vége, nem üres válasz', async () => {
		const service = setup('miss');
		get$.mockReturnValue(throwError(() => unreachable));

		await expect(
			firstValueFrom(service.fetchExternalProfile$('Opeth', 'Orchid'))
		).rejects.toBeInstanceOf(MusicBrainzUnavailableError);
		await expect(
			firstValueFrom(service.fetchExternalTracks$('Opeth', 'Orchid'))
		).rejects.toBeInstanceOf(MusicBrainzUnavailableError);
	});

	it('ha a MusicBrainz válaszolt, de nincs ilyen album, és a Discogs sem talál, a válasz null marad', async () => {
		const service = setup('miss');
		get$.mockReturnValue(of({ 'release-groups': [] }));

		await expect(
			firstValueFrom(service.fetchExternalProfile$('Opeth', 'Orchid'))
		).resolves.toBeNull();
	});
});
