import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { CollectionItemEntity, TrackEntity } from '@music-collection/api';
import { patchState, signalStore, withState } from '@ngrx/signals';

import { NowPlaying, PlayerStore } from '../../shared/player';
import { withCopyPlayer } from './copy-player.feature';

const ALBUM = {
	uid: 'album-1',
	name: 'Youthanasia',
	artist: { uid: 'artist-1', name: 'Megadeth' },
	spotifyAlbumId: '4cVHjCKKsEcpKnWZ4YfdmE',
} as never;

const item = {
	uid: 'copy-1',
	release: { uid: 'rel-1', album: ALBUM },
} as unknown as CollectionItemEntity;

const track = (uid: string) => ({ uid, name: uid }) as TrackEntity;

const Store = signalStore(
	withState<{ item: CollectionItemEntity | null; tracks: TrackEntity[] }>({
		item: null,
		tracks: [],
	}),
	withCopyPlayer()
);

function setup(now: NowPlaying | null = null, pagePlayable = true) {
	const player = {
		now: signal(now),
		pagePlayable: signal(pagePlayable),
		setPage: jest.fn(),
		clearPage: jest.fn(),
		playPageTrack: jest.fn(),
	};
	TestBed.configureTestingModule({
		providers: [Store, { provide: PlayerStore, useValue: player }],
	});

	return { player, store: TestBed.inject(Store) };
}

describe('withCopyPlayer', () => {
	afterEach(() => TestBed.resetTestingModule());

	// AC-1: the album of the copy is what the player gets ready to play.
	it('hands the player the album of the copy and its tracks', () => {
		const { player, store } = setup();
		patchState(store, { item, tracks: [track('t1'), track('t2')] });
		TestBed.tick();

		const page = player.setPage.mock.calls.at(-1)?.[0];

		expect(page.albumId).toBe('album-1');
		expect(page.tracks.map((t: { id: string }) => t.id)).toEqual([
			't1',
			't2',
		]);
	});

	// AC-2: no copy yet, nothing to play.
	it('hands the player nothing while the copy is not loaded', () => {
		const { player } = setup();
		TestBed.tick();

		expect(player.setPage).toHaveBeenLastCalledWith(null);
	});

	// AC-2: the button follows what the player can play.
	it('is playable only where the player is', () => {
		expect(setup(null, true).store.playable()).toBe(true);
		TestBed.resetTestingModule();
		expect(setup(null, false).store.playable()).toBe(false);
	});

	// AC-3: a row is marked only while its own album plays.
	it('marks the playing track of this album, not of another', () => {
		const now = (albumId: string) =>
			({ albumId, trackId: 't2' }) as NowPlaying;
		const own = setup(now('album-1')).store;
		patchState(own, { item });

		expect(own.playingTrackId()).toBe('t2');
		TestBed.resetTestingModule();

		const other = setup(now('album-9')).store;
		patchState(other, { item });

		expect(other.playingTrackId()).toBeNull();
	});

	// AC-3: a row hands the player the track asked for.
	it('plays the track it is asked for', () => {
		const { player, store } = setup();
		store.playTrack('t2');

		expect(player.playPageTrack).toHaveBeenCalledWith('t2');
	});

	// AC-4: leaving the page lets go of the player.
	it('clears the page when it is left', () => {
		const { player, store } = setup();
		patchState(store, { item });
		TestBed.tick();
		const page = player.setPage.mock.calls.at(-1)?.[0];

		TestBed.resetTestingModule();

		expect(player.clearPage).toHaveBeenCalledWith(page);
	});
});
