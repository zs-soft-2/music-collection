import { isYoutubePlaylistId, isYoutubeVideoId } from '@music-collection/api';

import type { YoutubeItem } from './youtube-playback.store';

/** What the dock adds to every embed URL. */
export interface YoutubeEmbedParams {
	origin: string;
	autoplay: boolean;
	/** Playlist position to start at; only a playlist reads it. */
	startIndex: number;
}

/**
 * The item is YouTube Music's: an album list or a track's YouTube Music
 * video. A public video is not.
 */
export function isYoutubeMusicItem(item: YoutubeItem | null): boolean {
	return item?.kind === 'playlist' || item?.kind === 'track';
}

/**
 * The embed URL of an item, or null for an id that does not pass the check.
 *
 * YouTube Music items load from `www.youtube.com`, the one host that knows
 * the viewer's YouTube sign-in: a subscriber hears them there without ads.
 * Public videos stay on the privacy-enhanced `youtube-nocookie.com`, which
 * holds off YouTube's storage until something is played.
 */
export function youtubeEmbedUrl(
	item: YoutubeItem,
	{ origin, autoplay, startIndex }: YoutubeEmbedParams
): string | null {
	const valid =
		item.kind === 'playlist'
			? isYoutubePlaylistId(item.id)
			: isYoutubeVideoId(item.id);
	if (!valid) {
		return null;
	}
	const params = new URLSearchParams({
		rel: '0',
		enablejsapi: '1',
		origin,
	});
	if (autoplay) {
		params.set('autoplay', '1');
	}
	if (item.kind === 'playlist') {
		params.set('list', item.id);
		params.set('index', String(startIndex));
	}
	const host =
		item.kind === 'video'
			? 'https://www.youtube-nocookie.com'
			: 'https://www.youtube.com';
	const path =
		item.kind === 'playlist' ? 'videoseries' : encodeURIComponent(item.id);

	return `${host}/embed/${path}?${params}`;
}

/** Where YouTube Music itself opens the item; none for a public video. */
export function youtubeMusicLink(item: YoutubeItem | null): string | null {
	if (item?.kind === 'playlist' && isYoutubePlaylistId(item.id)) {
		return `https://music.youtube.com/playlist?list=${item.id}`;
	}
	if (item?.kind === 'track' && isYoutubeVideoId(item.id)) {
		return `https://music.youtube.com/watch?v=${item.id}`;
	}
	return null;
}
