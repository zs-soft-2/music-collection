import { NEVER, of } from 'rxjs';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { AlbumStateService } from '@music-collection/api';
import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { AlbumDetailsEffect } from '../../data/album-details';
import { AudioCaptureEffect } from '../../data/audio';
import { ExternalPlayerConsentService } from '../../data/external-player';
import { PlayLogEffect } from '../../data/play-log';
import { MediaVolumeEffect, PlayerSettingsEffect } from '../../data/player';
import { RadioEffect } from '../../data/radio';
import { TrackDetailsEffect } from '../../data/track-details';
import { UserSettingsEffect } from '../../data/user-settings';
import { SpotifyEmbedStore } from '../spotify/spotify-embed.store';
import { SpotifyPlaybackStore } from '../spotify/spotify-playback.store';
import { YoutubePlaybackStore } from '../youtube/youtube-playback.store';

import type { PlayRequest } from './player-request';
import { PlayerStore } from './player.store';

/**
 * A stand-in where the store only reads: every member it is asked for is a
 * function that answers nothing, so a signal reads empty and a method does
 * nothing. The members the test looks at are given explicitly.
 */
function stub<T extends object>(given: Partial<Record<string, unknown>> = {}) {
	const made = new Map<PropertyKey, unknown>();

	return new Proxy(given, {
		get(target, key) {
			if (key in target) {
				return target[key as string];
			}
			if (!made.has(key)) {
				made.set(key, jest.fn());
			}
			return made.get(key);
		},
	}) as unknown as T;
}

const VIDEO = 'dQw4w9WgXcQ';

function setup({ spotifyPlaying = false, embedPlaying = false } = {}) {
	const youtube = {
		controllable: signal(true),
		playAlbum: jest.fn(),
		playVideos: jest.fn(),
		album: signal<unknown>(null),
		selection: signal<unknown>(null),
		started: signal(false),
		ended: signal(false),
		failure: signal(null),
		videoTitle: signal(null),
		playing: signal(false),
	};
	const spotify = {
		nowPlaying: signal(
			spotifyPlaying ? { paused: false, positionMs: 0 } : null
		),
		togglePlay: jest.fn(() => Promise.resolve()),
		connected: signal(false),
		hasOwnApp: signal(false),
	};

	const embed = {
		playing: signal(embedPlaying),
		pause: jest.fn(() => Promise.resolve()),
	};

	TestBed.configureTestingModule({
		providers: [
			provideI18nTesting(),
			{ provide: YoutubePlaybackStore, useValue: stub(youtube) },
			{ provide: SpotifyPlaybackStore, useValue: stub(spotify) },
			{ provide: SpotifyEmbedStore, useValue: stub(embed) },
			{
				provide: ExternalPlayerConsentService,
				useValue: stub({ allowed: signal(true) }),
			},
			{
				provide: AlbumStateService,
				useValue: stub({ selectEntities$: () => of([]) }),
			},
			{ provide: AlbumDetailsEffect, useValue: stub() },
			{
				provide: TrackDetailsEffect,
				useValue: stub({ lyrics$: () => of(null) }),
			},
			{
				provide: PlayLogEffect,
				useValue: stub({ recording: false }),
			},
			{ provide: MediaVolumeEffect, useValue: stub() },
			{
				provide: PlayerSettingsEffect,
				useValue: stub({ overrides$: () => NEVER, load$: () => NEVER }),
			},
			{ provide: AudioCaptureEffect, useValue: stub() },
			{
				provide: RadioEffect,
				useValue: stub({
					items$: () =>
						of([
							{
								kind: 'video',
								videoId: VIDEO,
								artistUid: 'band',
							},
							{ kind: 'album', uid: 'b' },
						]),
				}),
			},
			{
				provide: UserSettingsEffect,
				useValue: stub({
					value$: () => NEVER,
					save: () => Promise.resolve(),
				}),
			},
		],
	});

	return { store: TestBed.inject(PlayerStore), youtube, spotify, embed };
}

describe('PlayerStore.playVideo (AC-7)', () => {
	it('clears the session, so no sitting is kept with a video', () => {
		const { store, youtube } = setup();
		store.setPage({ albumId: 'album-1' } as PlayRequest);

		store.playVideo({ videoId: VIDEO, artistName: 'Havok' });

		expect(store.session()).toBeNull();
		expect(store.sessionSource()).toBe('youtube');
		expect(youtube.playAlbum).toHaveBeenCalledWith(
			expect.objectContaining({
				uid: `video:${VIDEO}`,
				artistName: 'Havok',
				items: [{ kind: 'video', id: VIDEO }],
			}),
			{ kind: 'video', id: VIDEO }
		);
	});

	it('pauses Spotify so the two do not play over each other', () => {
		const { store, spotify } = setup({ spotifyPlaying: true });

		store.playVideo({ videoId: VIDEO, artistName: 'Havok' });

		expect(spotify.togglePlay).toHaveBeenCalledTimes(1);
	});

	it('pauses the page’s Spotify frame too', () => {
		const { store, embed } = setup({ embedPlaying: true });

		store.playVideo({ videoId: VIDEO, artistName: 'Havok' });

		expect(embed.pause).toHaveBeenCalledTimes(1);
	});

	// The queue passes over a video that did not go on.
	it('says so when the YouTube player cannot be driven', () => {
		const { store, youtube } = setup();
		youtube.controllable.set(false);

		expect(store.playVideo({ videoId: VIDEO, artistName: 'Havok' })).toBe(
			false
		);
		expect(youtube.playAlbum).not.toHaveBeenCalled();
	});

	it('plays no id that fails the check', () => {
		const { store, youtube } = setup();

		store.playVideo({ videoId: 'short', artistName: 'Havok' });

		expect(youtube.playAlbum).not.toHaveBeenCalled();
	});
});

describe('PlayerStore.playVideos, the "Videók" section (AC-8)', () => {
	it('makes way for the video: Spotify paused, session cleared, station ended', async () => {
		const { store, youtube, spotify } = setup({ spotifyPlaying: true });
		await store.startStation({ kind: 'new' }, 'New');
		expect(store.stationLabel()).toBe('New');

		store.playVideos([VIDEO], 0, 'Havok');

		expect(spotify.togglePlay).toHaveBeenCalled();
		expect(store.session()).toBeNull();
		expect(store.queue()).toEqual([]);
		expect(store.stationLabel()).toBeNull();
		expect(youtube.playVideos).toHaveBeenCalledWith([VIDEO], 0, 'Havok');
	});
});

describe('PlayerStore.stageShowsVideo', () => {
	it('shows a subscriber’s YouTube Music track on the stage, as a video', () => {
		const { store, youtube } = setup();
		store.playVideo({ videoId: VIDEO, artistName: 'Havok' });
		youtube.album.set({
			uid: 'album-1',
			title: 'V',
			artistName: 'Havok',
			coverUrl: null,
			items: [{ kind: 'track', id: VIDEO }],
			trackNames: [],
		});
		youtube.started.set(true);
		youtube.selection.set({ kind: 'track', id: VIDEO });

		expect(store.stageShowsVideo()).toBe(true);
	});
});
