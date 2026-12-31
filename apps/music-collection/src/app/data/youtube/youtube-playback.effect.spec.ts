import { TestBed } from '@angular/core/testing';

import { FakeYtPlayer } from './testing/fake-youtube-playback.effect';
import { YoutubeIframeRepository } from './youtube-iframe.repository';
import { YT_PLAYING, YtPlayerOptions } from './youtube-iframe.types';
import {
	YoutubePlaybackEffect,
	YoutubePlayerEvents,
	YoutubePlayerState,
} from './youtube-playback.effect';

describe('YoutubePlaybackEffect', () => {
	let options: YtPlayerOptions | null;
	let player: FakeYtPlayer;
	let events: YoutubePlayerEvents & {
		states: YoutubePlayerState[];
		failures: number[];
	};

	beforeEach(() => {
		options = null;
		player = new FakeYtPlayer();
		const states: YoutubePlayerState[] = [];
		const failures: number[] = [];
		events = {
			states,
			failures,
			ready: () => undefined,
			stateChanged: (state) => states.push(state),
			failed: (code) => failures.push(code),
		};

		TestBed.configureTestingModule({
			providers: [
				{
					provide: YoutubeIframeRepository,
					useValue: {
						attach: (
							_: HTMLIFrameElement,
							given: YtPlayerOptions
						) => {
							options = given;
							return Promise.resolve(player);
						},
					},
				},
			],
		});
	});

	async function attached(): Promise<YtPlayerOptions> {
		await TestBed.inject(YoutubePlaybackEffect).attach(
			document.createElement('iframe'),
			events
		);
		if (!options) {
			throw new Error('not attached');
		}
		return options;
	}

	it('reports the player error code as a failure', async () => {
		const { events: handlers } = await attached();

		handlers?.onError?.({ target: player, data: 150 });

		expect(events.failures).toEqual([150]);
	});

	it('reports the playing item’s own title', async () => {
		const { events: handlers } = await attached();
		player.title = 'Holy Wars… The Punishment Due';

		handlers?.onStateChange?.({ target: player, data: YT_PLAYING });

		expect(events.states).toEqual([
			expect.objectContaining({
				playing: true,
				title: 'Holy Wars… The Punishment Due',
			}),
		]);
	});

	it('reports an empty title when the player cannot tell it', async () => {
		const { events: handlers } = await attached();
		player.getVideoData = () => {
			throw new Error('not ready');
		};

		handlers?.onStateChange?.({ target: player, data: YT_PLAYING });

		expect(events.states[0].title).toBe('');
	});
});
