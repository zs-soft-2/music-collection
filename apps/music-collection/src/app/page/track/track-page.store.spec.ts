import { BehaviorSubject, NEVER, Subject, of, throwError } from 'rxjs';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import {
	AlbumEntity,
	AlbumStateService,
	RoleNames,
	TrackEntity,
	YoutubeVideoResult,
} from '@music-collection/api';
import { provideI18nTesting } from '@music-collection/core/i18n/testing';
import { MusicCollectionEffect } from '@music-collection/domain/music-collection/core';
import { NgxPermissionsService } from 'ngx-permissions';

import { AlbumDetailsEffect } from '../../data/album-details';
import {
	TrackDetailsEffect,
	type TrackDetailsUpdate,
} from '../../data/track-details';
import { TrackImageEffect } from '../../data/track-image';
import { TrackMediaEffect } from '../../data/track-media';
import { PlayerStore } from '../../shared/player';
import { TrackPageStore } from './track-page.store';

/*
 * #138: the track page's YouTube video search, with every collaborator faked
 * at its edge (AC-5, AC-7, AC-8).
 */

const ALBUM = {
	uid: 'al1',
	name: 'Orchid',
	year: 1995,
	artist: { uid: 'ar1', name: 'Opeth' },
	coverImage: null,
} as unknown as AlbumEntity;

const TRACK = {
	uid: 't1',
	name: 'Forest of October',
	index: 2,
	durationSec: 362,
	album: { uid: 'al1' },
} as unknown as TrackEntity;

const video = (id: string): YoutubeVideoResult => ({
	id,
	title: id,
	channel: 'Opeth',
	thumbnailUrl: null,
	durationSec: 600,
	year: 1995,
});

const EXISTING = 'dQw4w9WgXcQ';

const NEXT_TRACK = {
	...TRACK,
	uid: 't2',
	name: 'Under the Weeping Moon',
	index: 3,
} as unknown as TrackEntity;

function setup(
	permission: string | null = 'updateTrackEntity',
	tracks: TrackEntity[] = [TRACK, NEXT_TRACK]
) {
	const setPage = jest.fn();
	const searchYoutubeVideos$ = jest.fn(() =>
		of({ videos: [] as YoutubeVideoResult[] })
	);
	const save = jest.fn(() => Promise.resolve());
	const permissions = new BehaviorSubject<Record<string, unknown>>(
		permission ? { [permission]: {} } : {}
	);
	const params = new BehaviorSubject(
		convertToParamMap({ albumId: 'al1', trackId: 't1' })
	);

	TestBed.resetTestingModule();
	TestBed.configureTestingModule({
		providers: [
			provideI18nTesting(),
			TrackPageStore,
			{
				provide: ActivatedRoute,
				useValue: {
					paramMap: params,
					queryParamMap: of(convertToParamMap({})),
				},
			},
			{
				provide: AlbumStateService,
				useValue: {
					selectEntities$: () => of([ALBUM]),
					dispatchListEntitiesAction: jest.fn(),
				},
			},
			{
				provide: NgxPermissionsService,
				useValue: { permissions$: permissions },
			},
			{
				provide: AlbumDetailsEffect,
				useValue: {
					load$: () => of({ tracks, contributions: [] }),
				},
			},
			{
				provide: TrackDetailsEffect,
				useValue: {
					lyrics$: () => of(null),
					searchYoutubeVideos$,
					save,
				},
			},
			{ provide: TrackImageEffect, useValue: {} },
			{ provide: TrackMediaEffect, useValue: {} },
			{
				provide: MusicCollectionEffect,
				useValue: { loadDefinition$: () => NEVER },
			},
			{
				provide: PlayerStore,
				useValue: {
					pagePlayable: signal(false),
					setPage,
					clearPage: jest.fn(),
				},
			},
		],
	});

	const store = TestBed.inject(TrackPageStore);

	TestBed.tick();

	const goToTrack = (trackId: string): void => {
		params.next(convertToParamMap({ albumId: 'al1', trackId }));
		TestBed.tick();
	};

	return { store, searchYoutubeVideos$, save, goToTrack, setPage };
}

beforeEach(() => {
	jest.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => jest.restoreAllMocks());

describe('TrackPageStore, YouTube video search (#138)', () => {
	it('searches on artist, album and track, and opens the picker (AC-5)', async () => {
		const { store, searchYoutubeVideos$ } = setup();

		searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video('aaaaaaaaaaa')] })
		);
		await store.searchYoutubeVideos('');

		expect(searchYoutubeVideos$).toHaveBeenCalledWith({
			artist: 'Opeth',
			album: 'Orchid',
			track: 'Forest of October',
			durationSec: 362,
		});
		expect(store.youtubePickerOpen()).toBe(true);
		expect(store.youtubeQuery()).toBe('Opeth Forest of October');
		expect(store.youtubeRows()).toEqual([
			{ ...video('aaaaaaaaaaa'), alreadyIn: false },
		]);
		expect(store.youtubeMessage()).toBeNull();
	});

	it('fills an empty link with the chosen video, and saves nothing (AC-3)', async () => {
		const { store, searchYoutubeVideos$ } = setup();

		searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video('aaaaaaaaaaa')] })
		);
		await store.searchYoutubeVideos('');

		expect(store.chooseYoutubeVideo('aaaaaaaaaaa', '')).toBe(
			'https://www.youtube.com/watch?v=aaaaaaaaaaa'
		);
		expect(store.youtubePickerOpen()).toBe(false);
		expect(store.saving()).toBe(false);
	});

	it('offers the results for a filled link but never replaces it (#138 AC-5, #145 AC-3)', async () => {
		const { store, searchYoutubeVideos$ } = setup();
		const link = `https://youtu.be/${EXISTING}`;

		searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video(EXISTING), video('aaaaaaaaaaa')] })
		);
		await store.searchYoutubeVideos(link);

		expect(store.youtubeMessage()).toBe(
			'page.track.youtube-already-filled'
		);
		expect(store.youtubeRows().map((row) => row.alreadyIn)).toEqual([
			true,
			false,
		]);
		expect(store.chooseYoutubeVideo('aaaaaaaaaaa', link)).toBeNull();
		expect(store.youtubeMessage()).toBe(
			'page.track.youtube-already-filled'
		);
	});

	it('a mentés csak a nyilvános videót viszi, a YouTube Music-azonosítóhoz nem nyúl (AC-3)', async () => {
		const { store, save } = setup();

		const update: TrackDetailsUpdate = {
			spotifyTrackId: null,
			youtubeVideoId: 'aaaaaaaaaaa',
			writers: [],
			lyrics: { text: '', synced: null },
		};

		await store.save(update);

		expect(save).toHaveBeenCalledTimes(1);
		const sent = (save.mock.calls[0] as unknown[])[1];
		expect(sent).toEqual(
			expect.objectContaining({ youtubeVideoId: 'aaaaaaaaaaa' })
		);
		expect(sent).not.toHaveProperty('youtubeMusicVideoId');
	});

	it.each([
		[of({ videos: [] }), 'page.track.youtube-not-found'],
		[
			throwError(() => ({ code: 'functions/resource-exhausted' })),
			'page.track.youtube-quota',
		],
		[throwError(() => new Error('down')), 'page.track.youtube-error'],
	])(
		'tells what went wrong (%#), and the button works again (AC-8)',
		async (reply, key) => {
			const { store, searchYoutubeVideos$ } = setup();

			searchYoutubeVideos$.mockReturnValue(reply as never);
			await store.searchYoutubeVideos('');

			expect(store.youtubeMessage()).toBe(key);
			expect(store.youtubePickerOpen()).toBe(false);
			expect(store.youtubeSearching()).toBe(false);
		}
	);

	it('starts no second search while one runs (FR-011)', async () => {
		const { store, searchYoutubeVideos$ } = setup();
		const pending = new Subject<{ videos: YoutubeVideoResult[] }>();

		searchYoutubeVideos$.mockReturnValue(pending as never);

		const first = store.searchYoutubeVideos('');

		await store.searchYoutubeVideos('');
		expect(searchYoutubeVideos$).toHaveBeenCalledTimes(1);

		pending.next({ videos: [] });
		pending.complete();
		await first;
	});

	it('clears the search state when the page moves to another track', async () => {
		const { store, searchYoutubeVideos$, goToTrack } = setup();

		searchYoutubeVideos$.mockReturnValue(
			of({ videos: [video('aaaaaaaaaaa')] })
		);
		await store.searchYoutubeVideos(EXISTING);
		expect(store.youtubePickerOpen()).toBe(true);

		goToTrack('t2');

		expect(store.track()?.uid).toBe('t2');
		expect(store.youtubePickerOpen()).toBe(false);
		expect(store.youtubeRows()).toEqual([]);
		expect(store.youtubeQuery()).toBe('');
		expect(store.youtubeMessage()).toBeNull();
		expect(store.youtubeSearching()).toBe(false);
	});

	it('drops a late answer for the previous track (AC-5)', async () => {
		const { store, searchYoutubeVideos$, goToTrack } = setup();
		const pending = new Subject<{ videos: YoutubeVideoResult[] }>();

		searchYoutubeVideos$.mockReturnValue(pending as never);

		const search = store.searchYoutubeVideos('');

		goToTrack('t2');
		pending.next({ videos: [video('aaaaaaaaaaa')] });
		pending.complete();
		await search;

		expect(store.youtubePickerOpen()).toBe(false);
		expect(store.youtubeRows()).toEqual([]);
		expect(store.youtubeMessage()).toBeNull();
		expect(store.youtubeSearching()).toBe(false);
	});

	it.each([
		['updateTrackEntity', true],
		[RoleNames.ADMIN, true],
		['updateAlbumEntity', false],
		[null, false],
	])(
		'with %s the search is allowed: %s (AC-7)',
		async (permission, allowed) => {
			const { store, searchYoutubeVideos$ } = setup(permission);

			expect(store.canEdit()).toBe(allowed);

			await store.searchYoutubeVideos('');

			expect(searchYoutubeVideos$).toHaveBeenCalledTimes(allowed ? 1 : 0);
		}
	);
});

describe('TrackPageStore, the YouTube Music track (#139 AC-2)', () => {
	const lastPage = (setPage: jest.Mock) =>
		setPage.mock.calls
			.map(([page]) => page)
			.filter(Boolean)
			.at(-1);

	it('hands the player the track’s YouTube Music video', () => {
		const { setPage } = setup(null, [
			{ ...TRACK, youtubeMusicVideoId: EXISTING } as TrackEntity,
		]);

		expect(lastPage(setPage)).toEqual(
			expect.objectContaining({
				trackId: 't1',
				youtubeMusicVideoId: EXISTING,
			})
		);
	});

	it('hands over no id that fails the check', () => {
		const { setPage } = setup(null, [
			{ ...TRACK, youtubeMusicVideoId: 'short' } as TrackEntity,
		]);

		expect(lastPage(setPage)).toEqual(
			expect.objectContaining({ youtubeMusicVideoId: null })
		);
	});
});
