import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { youtubeMusicLink } from './youtube-embed';
import { YoutubePanelComponent } from './youtube-panel.component';
import {
	YoutubeAlbum,
	YoutubeItem,
	YoutubePlaybackStore,
} from './youtube-playback.store';

const LIST = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';
const VIDEO = 'dQw4w9WgXcQ';

function render(selected: YoutubeItem, unplayable = false) {
	const album: YoutubeAlbum = {
		uid: 'album-1',
		title: 'Allied with the Enemy',
		artistName: 'Xentrix',
		coverUrl: null,
		items: [
			{ kind: 'playlist', id: LIST },
			{ kind: 'video', id: VIDEO },
		],
		trackNames: [],
	};
	const selection = signal<YoutubeItem | null>(selected);
	const youtube = {
		album: signal(album),
		selection,
		unplayable: signal(unplayable),
		musicLink: computed(() => youtubeMusicLink(selection())),
		open: jest.fn(),
		select: jest.fn(),
		setSlot: jest.fn(),
		clearSlot: jest.fn(),
		switchTo: jest.fn(),
	};

	TestBed.configureTestingModule({
		imports: [YoutubePanelComponent],
		providers: [
			provideI18nTesting(),
			{ provide: YoutubePlaybackStore, useValue: youtube },
		],
	});

	const fixture = TestBed.createComponent(YoutubePanelComponent);
	fixture.componentRef.setInput('album', album);
	fixture.detectChanges();

	return fixture.nativeElement as HTMLElement;
}

describe('YoutubePanelComponent, YouTube Music (AC-2, AC-4)', () => {
	it('links the list to YouTube Music’s own page', () => {
		const link = render({ kind: 'playlist', id: LIST }).querySelector(
			'[data-testid="youtube-music-link"]'
		);

		expect(link?.getAttribute('href')).toBe(
			`https://music.youtube.com/playlist?list=${LIST}`
		);
		expect(link?.getAttribute('target')).toBe('_blank');
		expect(link?.getAttribute('rel')).toBe('noopener');
	});

	it('has no YouTube Music link for a public video', () => {
		const element = render({ kind: 'video', id: VIDEO });

		expect(
			element.querySelector('[data-testid="youtube-music-link"]')
		).toBeNull();
	});

	it('says the list cannot be played here, and keeps the link', () => {
		const element = render({ kind: 'playlist', id: LIST }, true);

		expect(
			element.querySelector('[data-testid="youtube-unplayable"]')
				?.textContent
		).toContain('This album cannot be played here.');
		expect(
			element.querySelector('[data-testid="youtube-music-link"]')
		).not.toBeNull();
	});

	it('says nothing of refusal while the list plays', () => {
		const element = render({ kind: 'playlist', id: LIST });

		expect(
			element.querySelector('[data-testid="youtube-unplayable"]')
		).toBeNull();
	});
});
