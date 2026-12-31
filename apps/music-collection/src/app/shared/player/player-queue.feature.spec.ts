import { of } from 'rxjs';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { AlbumEntity } from '@music-collection/api';
import { signalStore } from '@ngrx/signals';

import { type QueueItem, RadioEffect } from '../../data/radio';
import { UserSettingsEffect } from '../../data/user-settings';

import {
	type QueuePlayer,
	queueTurn,
	withPlayerQueue,
} from './player-queue.feature';
import type { PlayRequest } from './player-request';

const VIDEO = 'dQw4w9WgXcQ';

function setup(stationItems: QueueItem[] = []) {
	const session = signal<PlayRequest | null>(null);
	const player: QueuePlayer & {
		playAlbumById: jest.Mock;
		playVideo: jest.Mock;
	} = {
		session,
		albums: signal([
			{ uid: 'a', name: 'A', artist: { uid: 'band', name: 'Havok' } },
			{ uid: 'b', name: 'B', artist: { uid: 'band', name: 'Havok' } },
			{ uid: 'c', name: 'C', artist: { uid: 'band', name: 'Havok' } },
		] as unknown as AlbumEntity[]),
		playersAllowed: signal(true),
		playableAlbumIds: signal(new Set(['a', 'b', 'c'])),
		activate: jest.fn(),
		playAlbumById: jest.fn(async (albumId: string) => {
			session.set({ albumId } as PlayRequest);
		}),
		playVideo: jest.fn(() => true),
	};
	const TestStore = signalStore(withPlayerQueue(player));

	TestBed.configureTestingModule({
		providers: [
			TestStore,
			{
				provide: RadioEffect,
				useValue: { items$: () => of(stationItems) },
			},
			{
				provide: UserSettingsEffect,
				useValue: {
					value$: () => of(false),
					save: () => Promise.resolve(),
				},
			},
		],
	});

	return { store: TestBed.inject(TestStore), player };
}

describe('withPlayerQueue (AC-5)', () => {
	it('counts only the records waiting, not the videos woven in', async () => {
		const { store } = setup([
			{ kind: 'album', uid: 'a' },
			{ kind: 'album', uid: 'b' },
			{ kind: 'video', videoId: VIDEO, artistUid: 'band' },
			{ kind: 'album', uid: 'c' },
		]);

		await store.startStation({ kind: 'new' }, 'New');

		expect(store.queue()).toHaveLength(3);
		expect(store.queuedRecordCount()).toBe(2);
	});

	it('plays a run of records one after another, as before', async () => {
		const { store, player } = setup();

		await store.playQueue(['a', 'b', 'c'], 'Shelf');

		expect(player.playAlbumById).toHaveBeenLastCalledWith('a');
		expect(store.queue()).toEqual([
			{ kind: 'album', uid: 'b' },
			{ kind: 'album', uid: 'c' },
		]);
		expect(store.onAir()).toEqual({ kind: 'album', uid: 'a' });

		await store.playNextAlbum();

		expect(player.playAlbumById).toHaveBeenLastCalledWith('b');
		expect(store.queueRecords().map((entry) => entry.kind)).toEqual([
			'album',
		]);
	});

	it('puts a waiting record on by its id, as before', async () => {
		const { store, player } = setup();
		await store.playQueue(['a', 'b', 'c'], 'Shelf');

		await store.playQueuedAlbum('c');

		expect(player.playAlbumById).toHaveBeenLastCalledWith('c');
		expect(store.queue()).toEqual([]);
	});

	it('holds a video of the station, and plays it on the YouTube player', async () => {
		const { store, player } = setup([
			{ kind: 'album', uid: 'a' },
			{ kind: 'video', videoId: VIDEO, artistUid: 'band' },
			{ kind: 'album', uid: 'b' },
		]);

		await store.startStation({ kind: 'new' }, 'New');
		expect(player.playAlbumById).toHaveBeenLastCalledWith('a');
		expect(store.queueRecords()[0]).toEqual(
			expect.objectContaining({ kind: 'video', artistName: 'Havok' })
		);

		await store.playNextAlbum();

		expect(player.playVideo).toHaveBeenCalledWith({
			videoId: VIDEO,
			artistName: 'Havok',
		});
		expect(store.onAir()).toEqual({
			kind: 'video',
			videoId: VIDEO,
			artistUid: 'band',
		});
		expect(store.queue()).toEqual([{ kind: 'album', uid: 'b' }]);
	});

	it('passes over a video that could not go on, rather than waiting on it', async () => {
		const { store, player } = setup([
			{ kind: 'album', uid: 'a' },
			{ kind: 'video', videoId: VIDEO, artistUid: 'band' },
			{ kind: 'album', uid: 'b' },
		]);
		player.playVideo.mockReturnValue(false);
		await store.startStation({ kind: 'new' }, 'New');

		await store.playNextAlbum();

		expect(player.playVideo).toHaveBeenCalled();
		expect(player.playAlbumById).toHaveBeenLastCalledWith('b');
		expect(store.onAir()).toEqual({ kind: 'album', uid: 'b' });
	});

	it('puts a waiting video on by its id', async () => {
		const { store, player } = setup([
			{ kind: 'album', uid: 'a' },
			{ kind: 'album', uid: 'b' },
			{ kind: 'video', videoId: VIDEO, artistUid: 'band' },
		]);
		await store.startStation({ kind: 'new' }, 'New');

		await store.playQueuedItem(VIDEO);

		expect(player.playVideo).toHaveBeenCalled();
		expect(store.queue()).toEqual([]);
	});

	it('shuffles the records around the videos, leaving those in place', async () => {
		const { store } = setup([
			{ kind: 'album', uid: 'a' },
			{ kind: 'album', uid: 'b' },
			{ kind: 'video', videoId: VIDEO, artistUid: 'band' },
			{ kind: 'album', uid: 'c' },
		]);
		await store.startStation({ kind: 'new' }, 'New');

		store.setShuffled(true);

		expect(store.queue()[1]).toEqual({
			kind: 'video',
			videoId: VIDEO,
			artistUid: 'band',
		});
		expect(
			store
				.queue()
				.filter((item) => item.kind === 'album')
				.map((item) => (item.kind === 'album' ? item.uid : ''))
				.sort()
		).toEqual(['b', 'c']);
	});

	it('forgets what is on air when the station stops', async () => {
		const { store } = setup([
			{ kind: 'album', uid: 'a' },
			{ kind: 'album', uid: 'b' },
		]);
		await store.startStation({ kind: 'new' }, 'New');

		store.stopStation();

		expect(store.onAir()).toBeNull();
		expect(store.queue()).toEqual([]);
	});
});

describe('queueTurn (AC-7)', () => {
	const video: QueueItem = { kind: 'video', videoId: VIDEO, artistUid: 'x' };
	const record: QueueItem = { kind: 'album', uid: 'a' };
	const quiet = {
		youtubeEnded: false,
		youtubeFailure: false,
		recordFinished: false,
	};

	it('moves on once a video has run out', () => {
		expect(queueTurn({ ...quiet, onAir: video, youtubeEnded: true })).toBe(
			'next'
		);
	});

	it('moves on by itself when the frame refused the video', () => {
		expect(
			queueTurn({ ...quiet, onAir: video, youtubeFailure: true })
		).toBe('next');
	});

	it('stays while the video plays', () => {
		expect(queueTurn({ ...quiet, onAir: video })).toBe('stay');
	});

	it('moves a record on only by its own end', () => {
		expect(
			queueTurn({
				...quiet,
				onAir: record,
				youtubeEnded: true,
				youtubeFailure: true,
			})
		).toBe('stay');
		expect(
			queueTurn({ ...quiet, onAir: record, recordFinished: true })
		).toBe('next');
	});

	it('moves a record on outside the queue’s doing too', () => {
		expect(queueTurn({ ...quiet, onAir: null, recordFinished: true })).toBe(
			'next'
		);
	});
});
