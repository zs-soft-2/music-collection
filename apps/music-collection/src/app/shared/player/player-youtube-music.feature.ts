import { inject } from '@angular/core';
import {
	patchState,
	signalStoreFeature,
	withHooks,
	withMethods,
	withState,
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { of, pipe, switchMap, tap } from 'rxjs';

import { UserSettingsEffect } from '../../data/user-settings';
import { YOUTUBE_MUSIC_SETTING } from '../../data/youtube';

export interface PlayerYoutubeMusicState {
	/**
	 * The collector says they subscribe to YouTube Music. Only then is it a
	 * source: its lists, its links and the card's red button. False until
	 * the setting is read, and for a guest who never turned it on.
	 */
	youtubeMusicSubscribed: boolean;
}

/** The YouTube Music switch of the profile, kept with the account. */
export function withPlayerYoutubeMusic() {
	return signalStoreFeature(
		withState<PlayerYoutubeMusicState>({ youtubeMusicSubscribed: false }),
		withMethods(
			(store, userSettingsEffect = inject(UserSettingsEffect)) => ({
				/** Turns YouTube Music on or off as a source, and keeps it. */
				setYoutubeMusicSubscribed(
					youtubeMusicSubscribed: boolean
				): void {
					patchState(store, { youtubeMusicSubscribed });
					userSettingsEffect
						.save(YOUTUBE_MUSIC_SETTING, youtubeMusicSubscribed)
						.catch((error) =>
							console.error(
								'YouTube Music setting not kept',
								error
							)
						);
				},

				/** The kept answer; it follows the account as it changes. */
				loadYoutubeMusic: rxMethod<void>(
					pipe(
						switchMap(() =>
							userSettingsEffect.value$(YOUTUBE_MUSIC_SETTING)
						),
						tap((youtubeMusicSubscribed) =>
							patchState(store, { youtubeMusicSubscribed })
						)
					)
				),
			})
		),
		withHooks({
			onInit: (store) => store.loadYoutubeMusic(of(undefined)),
		})
	);
}
