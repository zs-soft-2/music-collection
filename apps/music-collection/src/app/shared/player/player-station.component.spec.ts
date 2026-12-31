import { provideI18nTesting } from '@music-collection/core/i18n/testing';

import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { QueuedEntry } from './player-request';
import { PlayerStationComponent } from './player-station.component';
import { PlayerStore } from './player.store';

const VIDEO = 'dQw4w9WgXcQ';

function render(entries: QueuedEntry[]) {
	const player = {
		stationLabel: signal('New'),
		queue: signal(entries),
		queueRecords: signal(entries),
		queuedRecordCount: signal(
			entries.filter((entry) => entry.kind === 'album').length
		),
		shuffled: signal(false),
		setShuffled: jest.fn(),
		playNextAlbum: jest.fn(),
		stopStation: jest.fn(),
		playQueuedItem: jest.fn(() => Promise.resolve()),
	};

	TestBed.configureTestingModule({
		imports: [PlayerStationComponent],
		providers: [
			provideI18nTesting(),
			{ provide: PlayerStore, useValue: player },
		],
	});

	const fixture = TestBed.createComponent(PlayerStationComponent);
	fixture.detectChanges();
	const element = fixture.nativeElement as HTMLElement;

	// The waiting list opens on asking.
	(element.querySelector('[aria-expanded]') as HTMLButtonElement).click();
	fixture.detectChanges();

	return { element, player };
}

describe('PlayerStationComponent, the videos waiting (AC-7)', () => {
	const entries: QueuedEntry[] = [
		{
			kind: 'album',
			albumId: 'a',
			albumTitle: 'V',
			artistName: 'Havok',
			coverUrl: null,
		},
		{
			kind: 'video',
			videoId: VIDEO,
			artistName: 'Havok',
			thumbnailUrl: `https://i.ytimg.com/vi/${VIDEO}/mqdefault.jpg`,
		},
	];

	it('shows a video as "<band> – video", with its badge and thumbnail', () => {
		const { element } = render(entries);
		const row = element.querySelector('[data-testid="queued-video"]');

		expect(row?.querySelector('.title')?.textContent?.trim()).toBe(
			'Havok – video'
		);
		expect(row?.querySelector('.badge')?.textContent?.trim()).toBe('video');
		expect(row?.querySelector('img')?.getAttribute('src')).toBe(
			`https://i.ytimg.com/vi/${VIDEO}/mqdefault.jpg`
		);
	});

	it('puts the video on by its id when clicked', () => {
		const { element, player } = render(entries);

		(
			element.querySelector(
				'[data-testid="queued-video"]'
			) as HTMLButtonElement
		).click();

		expect(player.playQueuedItem).toHaveBeenCalledWith(VIDEO);
	});

	it('keeps the record rows as they were', () => {
		const { element, player } = render(entries);
		const row = element.querySelector(
			'.up-next li button:not([data-testid])'
		) as HTMLButtonElement;

		expect(row.querySelector('.title')?.textContent?.trim()).toBe('V');
		expect(row.getAttribute('title')).toBe('Play V now');

		row.click();
		expect(player.playQueuedItem).toHaveBeenCalledWith('a');
	});
});

describe('PlayerStationComponent, the waiting count (AC-7)', () => {
	const album = (albumId: string): QueuedEntry => ({
		kind: 'album',
		albumId,
		albumTitle: albumId,
		artistName: 'Havok',
		coverUrl: null,
	});
	const video: QueuedEntry = {
		kind: 'video',
		videoId: VIDEO,
		artistName: 'Havok',
		thumbnailUrl: `https://i.ytimg.com/vi/${VIDEO}/mqdefault.jpg`,
	};
	const label = (element: HTMLElement) =>
		element.querySelector('[aria-expanded]')?.textContent?.trim();

	it('counts the records waiting, not the videos between them', () => {
		const { element } = render([album('a'), video, album('b')]);

		expect(label(element)).toBe('2 more records waiting');
	});

	it('names the video when only a video is left', () => {
		const { element } = render([video]);

		expect(label(element)).toBe('1 more video waiting');
	});
});
