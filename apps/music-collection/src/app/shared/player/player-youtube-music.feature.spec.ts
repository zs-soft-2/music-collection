import { TestBed } from '@angular/core/testing';
import { signalStore } from '@ngrx/signals';
import { Subject } from 'rxjs';

import { UserSettingsEffect } from '../../data/user-settings';
import { YOUTUBE_MUSIC_SETTING } from '../../data/youtube';
import { withPlayerYoutubeMusic } from './player-youtube-music.feature';

const TestStore = signalStore(withPlayerYoutubeMusic());

describe('withPlayerYoutubeMusic', () => {
	let stored: Subject<boolean>;
	let save: jest.Mock;
	let store: InstanceType<typeof TestStore>;

	beforeEach(() => {
		stored = new Subject<boolean>();
		save = jest.fn(() => Promise.resolve());
		TestBed.configureTestingModule({
			providers: [
				TestStore,
				{
					provide: UserSettingsEffect,
					useValue: { value$: () => stored, save },
				},
			],
		});
		store = TestBed.inject(TestStore);
	});

	it('is off until the setting is read', () => {
		expect(store.youtubeMusicSubscribed()).toBe(false);
	});

	it('follows the kept setting', () => {
		stored.next(true);
		expect(store.youtubeMusicSubscribed()).toBe(true);

		stored.next(false);
		expect(store.youtubeMusicSubscribed()).toBe(false);
	});

	it('keeps the answer the collector gives', () => {
		store.setYoutubeMusicSubscribed(true);

		expect(store.youtubeMusicSubscribed()).toBe(true);
		expect(save).toHaveBeenCalledWith(YOUTUBE_MUSIC_SETTING, true);
	});

	it('logs a save that failed, and keeps the answer on screen', async () => {
		const error = jest
			.spyOn(console, 'error')
			.mockImplementation(() => undefined);
		save.mockReturnValue(Promise.reject(new Error('offline')));

		store.setYoutubeMusicSubscribed(true);
		await Promise.resolve();
		await Promise.resolve();

		expect(store.youtubeMusicSubscribed()).toBe(true);
		expect(error).toHaveBeenCalled();
		error.mockRestore();
	});
});
