import { UserSetting } from '../user-settings';

/**
 * Whether the collector subscribes to YouTube Music. It is their word, not
 * something the app can check: YouTube tells an embedding page nothing about
 * the viewer's account. With it on, YouTube Music becomes a source next to
 * Spotify (its album lists and track ids, loaded from `www.youtube.com`, so a
 * signed-in subscriber hears them without ads). Off by default, kept with the
 * account like the other playback settings.
 */
export const YOUTUBE_MUSIC_SETTING: UserSetting<boolean> = {
	id: 'youtube-music',
	featureKey: 'youtube-music-setting',
	storageKey: 'mc-youtube-music',
	toValue: (data) => data['subscribed'] === true,
	toDocument: (subscribed) => ({ subscribed }),
};
