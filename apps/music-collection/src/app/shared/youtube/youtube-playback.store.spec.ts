import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { ExternalPlayerConsentService } from '../../data/external-player';
import { YoutubePlaybackEffect } from '../../data/youtube';
import { FakeYoutubePlaybackEffect } from '../../data/youtube/testing/fake-youtube-playback.effect';
import { YoutubeAlbum, YoutubePlaybackStore } from './youtube-playback.store';

const LIST = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';
const VIDEO = 'dQw4w9WgXcQ';

const album = (items: YoutubeAlbum['items']): YoutubeAlbum => ({
	uid: 'album-1',
	title: 'Allied with the Enemy',
	artistName: 'Xentrix',
	coverUrl: null,
	items,
	trackNames: [],
});

describe('YoutubePlaybackStore, when the frame refuses (AC-4, AC-7)', () => {
	let effect: FakeYoutubePlaybackEffect;
	let store: InstanceType<typeof YoutubePlaybackStore>;

	beforeEach(async () => {
		effect = new FakeYoutubePlaybackEffect();
		TestBed.configureTestingModule({
			providers: [
				{ provide: YoutubePlaybackEffect, useValue: effect },
				{
					provide: ExternalPlayerConsentService,
					useValue: { allowed: signal(true) },
				},
			],
		});
		store = TestBed.inject(YoutubePlaybackStore);
	});

	const attached = async (items: YoutubeAlbum['items']) => {
		store.switchTo(album(items));
		store.attach(document.createElement('iframe'));
		await Promise.resolve();
		const events = effect.events;
		if (!events) {
			throw new Error('not attached');
		}
		return events;
	};

	it('says a blocked YouTube Music list cannot be played, and stays on it', async () => {
		const events = await attached([
			{ kind: 'playlist', id: LIST },
			{ kind: 'video', id: VIDEO },
		]);

		events.failed(150);

		expect(store.unplayable()).toBe(true);
		expect(store.selection()).toEqual({ kind: 'playlist', id: LIST });
		expect(store.musicLink()).toBe(
			`https://music.youtube.com/playlist?list=${LIST}`
		);
	});

	it('takes 101 for the same refusal', async () => {
		(await attached([{ kind: 'track', id: VIDEO }])).failed(101);

		expect(store.unplayable()).toBe(true);
	});

	it('does not call a blocked public video a YouTube Music refusal', async () => {
		(await attached([{ kind: 'video', id: VIDEO }])).failed(150);

		expect(store.unplayable()).toBe(false);
		expect(store.failure()).toEqual({
			item: { kind: 'video', id: VIDEO },
			code: 150,
		});
		expect(store.musicLink()).toBeNull();
	});

	it('keeps another error, but says nothing of embedding', async () => {
		(await attached([{ kind: 'playlist', id: LIST }])).failed(100);

		expect(store.failure()?.code).toBe(100);
		expect(store.unplayable()).toBe(false);
	});

	it('keeps the playing item’s own title', async () => {
		const events = await attached([{ kind: 'video', id: VIDEO }]);
		const state = {
			playlistIndex: -1,
			playing: true,
			ended: false,
			positionMs: 0,
			durationMs: 0,
		};

		events.stateChanged({ ...state, title: 'Questions' });
		events.stateChanged({ ...state, title: '' });

		expect(store.videoTitle()).toBe('Questions');
	});

	it('clears the refusal and the title with the next load', async () => {
		const events = await attached([{ kind: 'playlist', id: LIST }]);
		events.failed(150);
		events.stateChanged({
			playlistIndex: 0,
			playing: true,
			ended: false,
			positionMs: 0,
			durationMs: 0,
			title: 'Desperate Remedies',
		});

		store.playVideos([VIDEO], 0, 'Xentrix');

		expect(store.failure()).toBeNull();
		expect(store.unplayable()).toBe(false);
		expect(store.videoTitle()).toBeNull();
	});

	it('clears the refusal when another item is selected', async () => {
		(await attached([{ kind: 'playlist', id: LIST }])).failed(150);

		store.select({ kind: 'video', id: VIDEO });

		expect(store.failure()).toBeNull();
	});

	it('names a video by its own title, never by its place', async () => {
		const events = await attached([{ kind: 'video', id: VIDEO }]);

		expect(store.nowPlayingTitle()).toBeNull();

		events.stateChanged({
			playlistIndex: -1,
			playing: true,
			ended: false,
			positionMs: 0,
			durationMs: 0,
			title: 'Xentrix – Bleeding Out',
		});

		expect(store.nowPlayingTitle()).toBe('Xentrix – Bleeding Out');
	});

	it('names a playlist track by the album’s tracklist', async () => {
		store.switchTo({
			...album([{ kind: 'playlist', id: LIST }]),
			trackNames: ['Questions', 'Bleeding Out'],
		});
		store.attach(document.createElement('iframe'));
		await Promise.resolve();

		effect.events?.stateChanged({
			playlistIndex: 1,
			playing: true,
			ended: false,
			positionMs: 0,
			durationMs: 0,
			title: 'Bleeding Out (Official Audio)',
		});

		expect(store.nowPlayingTitle()).toBe('Bleeding Out');
	});
});
