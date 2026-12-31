import {
	type AlbumEntity,
	isSpotifyAlbumId,
	isYoutubePlaylistId,
	isYoutubeVideoId,
} from '@music-collection/api';
import { toAlbumCoverUrl } from '@music-collection/common/engine';

import type { PlayerSource, PlayerSourceSetting } from '../../data/player';

import type { QueueItem } from '../../data/radio';

import type { NowPlaying, PlayRequest, QueuedEntry } from './player-request';

/** Which sources a record could be played on at all. */
export interface AvailableSources {
	spotify: boolean;
	youtube: boolean;
}

/**
 * The source the setting picks out of those a record has, and null where it
 * has none. A source the setting names but the record lacks gives way to the
 * other one.
 *
 * `spotifyConnected` is asked only where the answer depends on it, so a
 * computed reading this does not follow the sign-in when it need not.
 */
export function chooseSource(
	setting: PlayerSourceSetting,
	{ spotify: onSpotify, youtube: onYoutube }: AvailableSources,
	spotifyConnected: () => boolean
): PlayerSource | null {
	switch (setting) {
		case 'spotify':
			return onSpotify ? 'spotify' : onYoutube ? 'youtube' : null;
		case 'youtube':
			return onYoutube ? 'youtube' : onSpotify ? 'spotify' : null;
		default:
			// Spotify when signed in to it, else YouTube, else Spotify (it
			// offers the sign-in).
			return onSpotify && spotifyConnected()
				? 'spotify'
				: onYoutube
					? 'youtube'
					: onSpotify
						? 'spotify'
						: null;
	}
}

/**
 * YouTube Music has the request: the collector subscribes, and there is the
 * album's YouTube Music list, or the track in focus has its YouTube Music
 * video. Public videos never make YouTube a source — they are no YouTube
 * Music, and a record heard as a run of clips is not the record.
 */
export function youtubeMusicPlayable(
	request: Pick<
		PlayRequest,
		'youtubePlaylistId' | 'trackId' | 'youtubeMusicVideoId'
	> | null,
	subscribed: boolean
): boolean {
	if (!subscribed || !request) {
		return false;
	}
	return (
		isYoutubePlaylistId(request.youtubePlaylistId) ||
		(!!request.trackId && isYoutubeVideoId(request.youtubeMusicVideoId))
	);
}

/** What plays now: the session's source first, then whichever plays. */
export function pickNow(
	sessionSource: PlayerSource | null,
	onSpotify: NowPlaying | null,
	onYoutube: NowPlaying | null
): NowPlaying | null {
	if (sessionSource === 'youtube') {
		return onYoutube ?? onSpotify;
	}
	if (sessionSource === 'spotify') {
		return onSpotify ?? onYoutube;
	}
	return onYoutube?.playing ? onYoutube : (onSpotify ?? onYoutube);
}

/** The albums a card can start, by the source it would start them on. */
export interface PlayableSources {
	spotify: Set<string>;
	youtube: Set<string>;
}

/**
 * The albums a card can start, by source. A Spotify album counts only with
 * the collector's own app; a YouTube one only for a YouTube Music subscriber,
 * by its saved YouTube Music list, and only while YouTube's player can be
 * driven at all. The album's public
 * videos are no YouTube Music album and never bring up the button.
 */
export function playableSourcesOf(
	albums: readonly AlbumEntity[],
	{
		ownApp,
		canDriveYoutube,
		subscribed,
	}: { ownApp: boolean; canDriveYoutube: boolean; subscribed: boolean }
): PlayableSources {
	const spotifyAlbums = new Set<string>();
	const youtubeAlbums = new Set<string>();

	for (const album of albums) {
		if (ownApp && isSpotifyAlbumId(album.spotifyAlbumId)) {
			spotifyAlbums.add(album.uid);
		}
		if (
			subscribed &&
			canDriveYoutube &&
			isYoutubePlaylistId(album.youtubePlaylistId)
		) {
			youtubeAlbums.add(album.uid);
		}
	}

	return { spotify: spotifyAlbums, youtube: youtubeAlbums };
}

/**
 * What waits in the queue as the catalog names it, in queue order: records
 * by their title, videos by their band. An entry the catalog cannot name — a
 * record it does not hold, a video of a band none of its records name — is
 * left out rather than standing in the list as a blank.
 */
export function queuedEntriesOf(
	queue: readonly QueueItem[],
	albums: readonly AlbumEntity[]
): QueuedEntry[] {
	const named = new Map(albums.map((album) => [album.uid, album]));
	const bands = new Map<string, string>();

	for (const album of albums) {
		if (album.artist?.uid && album.artist.name) {
			bands.set(album.artist.uid, album.artist.name);
		}
	}

	return queue.flatMap((item): QueuedEntry[] => {
		if (item.kind === 'video') {
			const artistName = bands.get(item.artistUid);

			return artistName
				? [
						{
							kind: 'video',
							videoId: item.videoId,
							artistName,
							thumbnailUrl: `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`,
						},
					]
				: [];
		}
		const album = named.get(item.uid);

		return album
			? [
					{
						kind: 'album',
						albumId: item.uid,
						albumTitle: album.name,
						artistName: album.artist?.name ?? null,
						coverUrl: toAlbumCoverUrl(album),
					},
				]
			: [];
	});
}

/** Where a player reported to be, as it last said so. */
export interface ReportedPosition {
	playing: boolean;
	positionMs: number;
	/** When it said so. */
	positionAt: number;
	/** 0 where the length is not known. */
	durationMs: number;
}

/**
 * Where a player is now: it reports its place now and then, and while it
 * plays the time since is counted on top, kept within the record's length.
 */
export function runningPositionMs(
	{ playing, positionMs, positionAt, durationMs }: ReportedPosition,
	now: number
): number {
	const position = playing ? positionMs + (now - positionAt) : positionMs;

	return Math.min(Math.max(0, position), durationMs || position);
}

/**
 * Whether the volume slider does anything for what plays now. Another
 * Spotify device answers for itself; what plays in this page follows the
 * page, which on iPhone and iPad cannot set a volume at all.
 */
export function volumeAdjustable(playing: {
	onSpotify: boolean;
	deviceAllows: boolean;
	remoteDevice: boolean;
	pageSetsVolume: boolean;
}): boolean {
	if (!playing.onSpotify) {
		return playing.pageSetsVolume;
	}
	return (
		playing.deviceAllows && (playing.remoteDevice || playing.pageSetsVolume)
	);
}
