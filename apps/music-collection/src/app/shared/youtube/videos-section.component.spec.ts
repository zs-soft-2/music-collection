import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { PlayerStore } from '../player/player.store';

import { VideosSectionComponent } from './videos-section.component';
import { YoutubePlaybackStore } from './youtube-playback.store';

const A = 'aaaaaaaaaaa';
const B = 'bbbbbbbbbbb';

function render(videoIds: string[], embedAllowed = true) {
	const youtube = { embedAllowed: signal(embedAllowed) };
	const player = { playVideos: jest.fn() };

	TestBed.configureTestingModule({
		imports: [VideosSectionComponent],
		providers: [
			provideI18nTesting(),
			{ provide: YoutubePlaybackStore, useValue: youtube },
			{ provide: PlayerStore, useValue: player },
		],
	});

	const fixture = TestBed.createComponent(VideosSectionComponent);

	fixture.componentRef.setInput('videoIds', videoIds);
	fixture.componentRef.setInput('label', 'Xentrix');
	fixture.detectChanges();

	return { element: fixture.nativeElement as HTMLElement, player };
}

describe('VideosSectionComponent (REQ-YT-013)', () => {
	it('minden videóhoz bélyegképet mutat, sorrendben, az érvénytelent kihagyja', () => {
		const { element } = render([A, 'short', B]);
		const videos = [...element.querySelectorAll('[data-video]')];

		expect(videos.map((video) => video.getAttribute('data-video'))).toEqual(
			[A, B]
		);
		expect(element.querySelector('img')?.getAttribute('src')).toBe(
			`https://i.ytimg.com/vi/${A}/mqdefault.jpg`
		);
	});

	it('kattintásra a lapon játssza a videót', () => {
		const { element, player } = render([A, B]);

		(
			element.querySelectorAll('button.video')[1] as HTMLButtonElement
		).click();

		expect(player.playVideos).toHaveBeenCalledWith([A, B], 1, 'Xentrix');
	});

	it('a külső lejátszó engedélye nélkül a YouTube-ra linkel', () => {
		const { element } = render([A], false);

		expect(element.querySelector('button')).toBeNull();
		expect(element.querySelector('a.video')?.getAttribute('href')).toBe(
			`https://www.youtube.com/watch?v=${A}`
		);
	});
});
