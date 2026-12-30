import { firstValueFrom, of } from 'rxjs';

import { TestBed } from '@angular/core/testing';
import type { TrackEntity } from '@music-collection/api';

import { TrackStatsEffect } from './track-stats.effect';
import { TrackStatsRepository } from './track-stats.repository';

const track = (overrides: Partial<TrackEntity>) =>
	({ uid: 't', albumUid: 'a', ...overrides }) as TrackEntity;

function load(tracks: TrackEntity[]) {
	TestBed.configureTestingModule({
		providers: [
			{
				provide: TrackStatsRepository,
				useValue: {
					list$: () => of(tracks),
					lyricsCount$: () => of(0),
				},
			},
		],
	});

	return firstValueFrom(TestBed.inject(TrackStatsEffect).load$());
}

describe('TrackStatsEffect, the two YouTube fields (#145, AC-6)', () => {
	afterEach(() => TestBed.resetTestingModule());

	it('counts the public video and the YouTube Music id apart', async () => {
		const stats = await load([
			track({ uid: 'public', youtubeVideoId: 'aaaaaaaaaaa' }),
			track({ uid: 'music', youtubeMusicVideoId: 'bbbbbbbbbbb' }),
			track({
				uid: 'both',
				youtubeVideoId: 'ccccccccccc',
				youtubeMusicVideoId: 'ddddddddddd',
			}),
			track({ uid: 'none' }),
		]);

		expect(stats.total).toBe(4);
		expect(stats.withYoutube).toBe(2);
		expect(stats.withYoutubeMusic).toBe(2);
	});

	it('an empty string counts in neither', async () => {
		const stats = await load([
			track({ youtubeVideoId: '', youtubeMusicVideoId: '' }),
		]);

		expect(stats.withYoutube).toBe(0);
		expect(stats.withYoutubeMusic).toBe(0);
	});
});
