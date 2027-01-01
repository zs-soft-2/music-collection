import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ExternalPlayerConsentService } from '../../data/external-player';
import { PlayerStore } from '../player/player.store';
import { YoutubeDockComponent } from './youtube-dock.component';
import { YoutubeItem, YoutubePlaybackStore } from './youtube-playback.store';

const PLAYLIST: YoutubeItem = {
	kind: 'playlist',
	id: 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I',
};

function render(state: {
	autoplay: boolean;
	started: boolean;
	inSlot?: boolean;
	selection?: YoutubeItem;
	stageOpen?: boolean;
	stageSlot?: HTMLElement | null;
}) {
	const youtube = {
		selection: signal<YoutubeItem | null>(state.selection ?? PLAYLIST),
		autoplay: signal(state.autoplay),
		started: signal(state.started),
		inSlot: signal(state.inSlot ?? false),
		slot: signal(null),
		stageSlot: signal<HTMLElement | null>(state.stageSlot ?? null),
		startIndex: signal(0),
		album: signal({ uid: 'album-1', title: 'Allied with the Enemy' }),
		nowPlayingTitle: signal<string | null>(null),
		attach: jest.fn(),
		close: jest.fn(),
	};

	TestBed.configureTestingModule({
		imports: [YoutubeDockComponent],
		providers: [
			provideI18nTesting(),
			provideRouter([]),
			{ provide: YoutubePlaybackStore, useValue: youtube },
			{
				provide: PlayerStore,
				useValue: {
					stageOpen: signal(state.stageOpen ?? false),
					closeYoutube: jest.fn(),
				},
			},
			{
				provide: ExternalPlayerConsentService,
				useValue: { allowed: signal(true) },
			},
		],
	});

	const fixture = TestBed.createComponent(YoutubeDockComponent);

	fixture.detectChanges();

	return fixture.nativeElement as HTMLElement;
}

describe('YoutubeDockComponent, off the album page', () => {
	// Off the album page there is no slot: the frame floats. It has to be
	// there before anything can start, or a card's YouTube button and a video
	// of the artist page never play.
	it('shows the frame once the listener asked for something to play', () => {
		const element = render({ autoplay: true, started: false });

		expect(element.querySelector('iframe')).not.toBeNull();
	});

	it('keeps the frame hidden for an album page merely opened', () => {
		const element = render({ autoplay: false, started: false });

		expect(element.querySelector('iframe')).toBeNull();
	});

	it('keeps showing it once something has played', () => {
		const element = render({ autoplay: false, started: true });

		expect(element.querySelector('iframe')).not.toBeNull();
	});

	// Closing goes through the main player, so the session and the stage close
	// with the frame; a bare youtube.close() would strand the stage on
	// "nothing to play" off an album page.
	it('closes through the player, not the YouTube store alone', () => {
		const element = render({ autoplay: true, started: true });
		const player = TestBed.inject(PlayerStore);
		const close = element.querySelector('.close') as HTMLButtonElement;

		close.click();

		expect(player.closeYoutube).toHaveBeenCalled();
	});
});

describe('YoutubeDockComponent, the embed host (AC-2)', () => {
	const src = (element: HTMLElement) =>
		new URL(element.querySelector('iframe')?.getAttribute('src') ?? '');

	it('loads a YouTube Music list from www.youtube.com', () => {
		const url = src(render({ autoplay: true, started: false }));

		expect(url.origin).toBe('https://www.youtube.com');
		expect(url.pathname).toBe('/embed/videoseries');
		expect(url.searchParams.get('list')).toBe(PLAYLIST.id);
	});

	it('loads a YouTube Music track from www.youtube.com', () => {
		const url = src(
			render({
				autoplay: true,
				started: false,
				selection: { kind: 'track', id: 'dQw4w9WgXcQ' },
			})
		);

		expect(url.origin).toBe('https://www.youtube.com');
		expect(url.pathname).toBe('/embed/dQw4w9WgXcQ');
	});

	it('keeps a public video on youtube-nocookie.com', () => {
		const url = src(
			render({
				autoplay: true,
				started: false,
				selection: { kind: 'video', id: 'dQw4w9WgXcQ' },
			})
		);

		expect(url.origin).toBe('https://www.youtube-nocookie.com');
	});

	it('loads nothing for an id that fails the check', () => {
		const element = render({
			autoplay: true,
			started: false,
			selection: { kind: 'video', id: 'bad"id' },
		});

		expect(element.querySelector('iframe')).toBeNull();
	});
});

describe('YoutubeDockComponent, on the full-screen player', () => {
	const stageSlot = () => {
		const element = document.createElement('div');
		element.getBoundingClientRect = () =>
			({ top: 100, left: 50, width: 640, height: 360 }) as DOMRect;
		return element;
	};

	it('stands over the stage’s place for the video, without the corner bar', () => {
		const element = render({
			autoplay: true,
			started: true,
			selection: { kind: 'video', id: 'dQw4w9WgXcQ' },
			stageOpen: true,
			stageSlot: stageSlot(),
		});
		const dock = element.querySelector('.dock') as HTMLElement;

		expect(dock.classList).toContain('staged');
		expect(dock.classList).not.toContain('floating');
		expect(dock.querySelector('.bar')).toBeNull();
		expect(dock.style.top).toBe('100px');
		expect(dock.style.width).toBe('640px');
	});

	it('floats in the corner while the stage offers no place', () => {
		const element = render({
			autoplay: true,
			started: true,
			stageOpen: true,
			stageSlot: null,
		});

		expect(element.querySelector('.dock')?.classList).toContain('floating');
	});
});
