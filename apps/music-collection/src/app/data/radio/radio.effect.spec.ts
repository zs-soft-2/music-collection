import { BehaviorSubject, firstValueFrom, of } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import {
	AlbumEntity,
	AlbumStateService,
	ArtistEntity,
	ArtistStateService,
	CollectionItemStateService,
} from '@music-collection/api';
import { MusicCollectionEffect } from '@music-collection/domain/music-collection/core';

import { BandOfTheWeekEffect } from '../band-of-the-week';
import { RatingEffect } from '../rating';

import { RadioEffect } from './radio.effect';

const SPOTIFY_ID = '4LH4d3cOWNNsVw41Gqt2kv';
const LIST_ID = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';
const VIDEO_ID = 'dQw4w9WgXcQ';

const album = (uid: string, fields: Partial<AlbumEntity> = {}) =>
	({
		uid,
		name: uid,
		styles: [],
		updatedAt: 0,
		artist: { uid: 'band', name: 'Band' },
		...fields,
	}) as unknown as AlbumEntity;

describe('RadioEffect', () => {
	let albums: BehaviorSubject<AlbumEntity[]>;
	let artists: BehaviorSubject<ArtistEntity[]>;

	beforeEach(() => {
		albums = new BehaviorSubject<AlbumEntity[]>([]);
		artists = new BehaviorSubject<ArtistEntity[]>([]);

		TestBed.configureTestingModule({
			providers: [
				{
					provide: AlbumStateService,
					useValue: {
						selectEntities$: () => albums,
						dispatchListEntitiesAction: jest.fn(),
					},
				},
				{
					provide: ArtistStateService,
					useValue: {
						selectEntities$: () => artists,
						dispatchListEntitiesAction: jest.fn(),
					},
				},
				{
					provide: CollectionItemStateService,
					useValue: { selectLoadedEntities$: () => of([]) },
				},
				{ provide: MusicCollectionEffect, useValue: {} },
				{
					provide: BandOfTheWeekEffect,
					useValue: { current$: () => of(null) },
				},
				{ provide: RatingEffect, useValue: { list$: () => of([]) } },
			],
		});
	});

	const station = (playable: string[]) =>
		firstValueFrom(
			TestBed.inject(RadioEffect).albums$(
				{ kind: 'new' },
				new Set(playable)
			)
		);

	// FR-017, the sync gate decision of 2026-12-30.
	it('counts an album with only public videos as no record', async () => {
		albums.next([
			album('on-spotify', { spotifyAlbumId: SPOTIFY_ID }),
			album('on-list', { youtubePlaylistId: LIST_ID }),
			album('videos-only', { youtubeVideoIds: [VIDEO_ID] }),
		]);

		const uids = await station(['on-spotify', 'on-list', 'videos-only']);

		expect(uids.sort()).toEqual(['on-list', 'on-spotify']);
	});

	it('counts an album with no source as no record', async () => {
		albums.next([
			album('on-spotify', { spotifyAlbumId: SPOTIFY_ID }),
			album('nothing'),
		]);

		expect(await station(['on-spotify', 'nothing'])).toEqual([
			'on-spotify',
		]);
	});

	describe('items$ (AC-6)', () => {
		const spotify = (uid: string, artistUid: string) =>
			album(uid, {
				spotifyAlbumId: SPOTIFY_ID,
				artist: { uid: artistUid, name: artistUid },
			} as Partial<AlbumEntity>);
		const items = (playable: string[]) =>
			firstValueFrom(
				TestBed.inject(RadioEffect).items$(
					{ kind: 'new' },
					new Set(playable),
					(ids) => [...ids].sort()
				)
			);

		it('puts a video of the previous record’s band at every fifth place', async () => {
			const uids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
			albums.next(uids.map((uid) => spotify(uid, 'band')));
			artists.next([
				{ uid: 'band', youtubeVideoIds: [VIDEO_ID, 'short'] },
			] as unknown as ArtistEntity[]);

			const queue = await items(uids);

			expect(queue.map((item) => item.kind)).toEqual([
				'album',
				'album',
				'album',
				'album',
				'video',
				'album',
				'album',
			]);
			expect(queue[4]).toEqual({
				kind: 'video',
				videoId: VIDEO_ID,
				artistUid: 'band',
			});
		});

		it('plays every video once, and no invalid id', async () => {
			const uids = Array.from({ length: 12 }, (_, at) => `a${at + 10}`);
			albums.next(uids.map((uid) => spotify(uid, 'band')));
			artists.next([
				{ uid: 'band', youtubeVideoIds: [VIDEO_ID, 'short'] },
			] as unknown as ArtistEntity[]);

			const videos = (await items(uids)).filter(
				(item) => item.kind === 'video'
			);

			expect(videos).toEqual([
				{ kind: 'video', videoId: VIDEO_ID, artistUid: 'band' },
			]);
		});

		it('asks for the artist catalog once, though the store says "none" again', () => {
			const uids = ['a1', 'a2'];
			albums.next(uids.map((uid) => spotify(uid, 'band')));
			const subscription = TestBed.inject(RadioEffect)
				.items$({ kind: 'new' }, new Set(uids))
				.subscribe();

			artists.next([]);
			artists.next([]);
			subscription.unsubscribe();

			expect(
				TestBed.inject(ArtistStateService).dispatchListEntitiesAction
			).toHaveBeenCalledTimes(1);
		});

		it('has the records alone where the band has no video', async () => {
			const uids = ['a1', 'a2', 'a3', 'a4', 'a5', 'a6'];
			albums.next(uids.map((uid) => spotify(uid, 'band')));

			const queue = await items(uids);

			expect(queue.every((item) => item.kind === 'album')).toBe(true);
			expect(queue).toHaveLength(6);
		});
	});
});
