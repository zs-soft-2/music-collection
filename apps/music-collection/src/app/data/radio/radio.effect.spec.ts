import { BehaviorSubject, firstValueFrom, of } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import {
	AlbumEntity,
	AlbumStateService,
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

	beforeEach(() => {
		albums = new BehaviorSubject<AlbumEntity[]>([]);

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
});
