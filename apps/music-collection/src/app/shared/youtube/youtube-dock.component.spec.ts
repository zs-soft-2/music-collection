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
}) {
	const youtube = {
		selection: signal<YoutubeItem | null>(PLAYLIST),
		autoplay: signal(state.autoplay),
		started: signal(state.started),
		inSlot: signal(state.inSlot ?? false),
		slot: signal(null),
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
			{ provide: PlayerStore, useValue: { stageOpen: signal(false) } },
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
});
