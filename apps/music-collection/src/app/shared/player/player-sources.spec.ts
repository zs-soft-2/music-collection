import type { AlbumEntity } from '@music-collection/api';

import type { NowPlaying } from './player-request';
import {
	chooseSource,
	pickNow,
	playableSourcesOf,
	queuedEntriesOf,
	runningPositionMs,
	volumeAdjustable,
	youtubeMusicPlayable,
} from './player-sources';

const both = { spotify: true, youtube: true };
const spotifyOnly = { spotify: true, youtube: false };
const youtubeOnly = { spotify: false, youtube: true };
const neither = { spotify: false, youtube: false };

describe('chooseSource', () => {
	const signedIn = () => true;
	const signedOut = () => false;

	it('keeps to the source the setting names, where the record has it', () => {
		expect(chooseSource('spotify', both, signedOut)).toBe('spotify');
		expect(chooseSource('youtube', both, signedIn)).toBe('youtube');
	});

	it('gives way to the other source where the record lacks it', () => {
		expect(chooseSource('spotify', youtubeOnly, signedIn)).toBe('youtube');
		expect(chooseSource('youtube', spotifyOnly, signedIn)).toBe('spotify');
	});

	it('has no source for a record on neither', () => {
		expect(chooseSource('spotify', neither, signedIn)).toBeNull();
		expect(chooseSource('youtube', neither, signedIn)).toBeNull();
		expect(chooseSource('auto', neither, signedIn)).toBeNull();
	});

	it('picks Spotify when signed in to it, else YouTube, else Spotify', () => {
		expect(chooseSource('auto', both, signedIn)).toBe('spotify');
		expect(chooseSource('auto', both, signedOut)).toBe('youtube');
		expect(chooseSource('auto', spotifyOnly, signedOut)).toBe('spotify');
		expect(chooseSource('auto', youtubeOnly, signedIn)).toBe('youtube');
	});

	// A computed reading this follows the sign-in only where it matters.
	it('asks about the sign-in only where the answer depends on it', () => {
		const connected = jest.fn(() => true);

		chooseSource('spotify', both, connected);
		chooseSource('auto', youtubeOnly, connected);

		expect(connected).not.toHaveBeenCalled();

		chooseSource('auto', both, connected);

		expect(connected).toHaveBeenCalledTimes(1);
	});
});

describe('pickNow', () => {
	const now = (
		source: NowPlaying['source'],
		playing: boolean
	): NowPlaying => ({
		source,
		title: 'Post-Truth Era',
		subtitle: 'Havok',
		coverUrl: null,
		playing,
		albumId: null,
		trackId: null,
	});
	const spotify = now('spotify', false);
	const youtube = now('youtube', false);

	it("prefers the session's own source", () => {
		expect(pickNow('spotify', spotify, youtube)).toBe(spotify);
		expect(pickNow('youtube', spotify, youtube)).toBe(youtube);
	});

	it('falls back to the other source', () => {
		expect(pickNow('spotify', null, youtube)).toBe(youtube);
		expect(pickNow('youtube', spotify, null)).toBe(spotify);
	});

	it('without a session, takes YouTube only while it plays', () => {
		const playing = now('youtube', true);

		expect(pickNow(null, spotify, playing)).toBe(playing);
		expect(pickNow(null, spotify, youtube)).toBe(spotify);
		expect(pickNow(null, null, youtube)).toBe(youtube);
		expect(pickNow(null, null, null)).toBeNull();
	});
});

const album = (uid: string, changes: Partial<AlbumEntity> = {}): AlbumEntity =>
	({ uid, name: `Album ${uid}`, ...changes }) as AlbumEntity;

describe('playableSourcesOf', () => {
	const albums = [
		album('on-spotify', { spotifyAlbumId: '4aawyAB9vmqN3uQ7FjRGTy' }),
		album('on-playlist', {
			youtubePlaylistId: 'PLx0sYbCqOb8TBPRdmBHs5Iftvv9TPboYG',
		}),
		album('on-video', { youtubeVideoIds: ['short', 'dQw4w9WgXcQ'] }),
		album('broken', {
			spotifyAlbumId: 'not-an-id',
			youtubeVideoIds: ['short'],
		}),
	];

	it('sorts the albums by the source a card would start them on', () => {
		expect(
			playableSourcesOf(albums, {
				ownApp: true,
				canDriveYoutube: true,
				subscribed: true,
			})
		).toEqual({
			spotify: new Set(['on-spotify']),
			youtube: new Set(['on-playlist']),
		});
	});

	// Public videos are no YouTube Music album: only the saved list counts.
	it('counts no YouTube album by its videos alone', () => {
		expect(
			playableSourcesOf(albums, {
				ownApp: true,
				canDriveYoutube: true,
				subscribed: true,
			}).youtube.has('on-video')
		).toBe(false);
	});

	// The embedded frame plays on the record's own page; a card has none.
	it('counts no Spotify album without the collector’s own app', () => {
		expect(
			playableSourcesOf(albums, {
				ownApp: false,
				canDriveYoutube: true,
				subscribed: true,
			}).spotify.size
		).toBe(0);
	});

	// AC-3: without the subscription YouTube Music is nowhere, not even on a card.
	it('a non-subscriber gets no YouTube album', () => {
		const sources = playableSourcesOf(albums, {
			ownApp: true,
			canDriveYoutube: true,
			subscribed: false,
		});

		expect(sources.youtube.size).toBe(0);
		expect(sources.spotify).toEqual(new Set(['on-spotify']));
	});

	it('counts no YouTube album while YouTube cannot be driven', () => {
		expect(
			playableSourcesOf(albums, {
				ownApp: true,
				canDriveYoutube: false,
				subscribed: true,
			}).youtube.size
		).toBe(0);
	});
});

describe('queuedEntriesOf', () => {
	const havok = (uid: string) =>
		album(uid, {
			artist: { uid: 'x', name: 'Havok' } as AlbumEntity['artist'],
			coverImageUrl: 'https://example.com/a.jpg',
		});

	it('names the waiting records in queue order', () => {
		expect(
			queuedEntriesOf(
				[
					{ kind: 'album', uid: 'b' },
					{ kind: 'album', uid: 'a' },
				],
				[havok('a'), album('b')]
			)
		).toEqual([
			{
				kind: 'album',
				albumId: 'b',
				albumTitle: 'Album b',
				artistName: null,
				coverUrl: null,
			},
			{
				kind: 'album',
				albumId: 'a',
				albumTitle: 'Album a',
				artistName: 'Havok',
				coverUrl: 'https://example.com/a.jpg',
			},
		]);
	});

	// AC-7: a video stands in the list by its band, with its thumbnail.
	it('names a waiting video by its band', () => {
		expect(
			queuedEntriesOf(
				[{ kind: 'video', videoId: 'dQw4w9WgXcQ', artistUid: 'x' }],
				[havok('a')]
			)
		).toEqual([
			{
				kind: 'video',
				videoId: 'dQw4w9WgXcQ',
				artistName: 'Havok',
				thumbnailUrl:
					'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
			},
		]);
	});

	it('leaves out what the catalog cannot name', () => {
		expect(
			queuedEntriesOf(
				[
					{ kind: 'album', uid: 'gone' },
					{
						kind: 'video',
						videoId: 'dQw4w9WgXcQ',
						artistUid: 'nobody',
					},
				],
				[album('a')]
			)
		).toEqual([]);
	});
});

describe('runningPositionMs', () => {
	const reported = {
		positionMs: 10_000,
		positionAt: 1_000,
		durationMs: 60_000,
	};

	it('stays where it was reported while paused', () => {
		expect(runningPositionMs({ ...reported, playing: false }, 9_000)).toBe(
			10_000
		);
	});

	it('counts the time since the report while playing', () => {
		expect(runningPositionMs({ ...reported, playing: true }, 6_000)).toBe(
			15_000
		);
	});

	it('keeps within the record', () => {
		expect(runningPositionMs({ ...reported, playing: true }, 999_000)).toBe(
			60_000
		);
		expect(
			runningPositionMs(
				{ ...reported, positionMs: 0, playing: true },
				-5_000
			)
		).toBe(0);
	});

	it('runs on where the length is not known', () => {
		expect(
			runningPositionMs(
				{ ...reported, durationMs: 0, playing: true },
				101_000
			)
		).toBe(110_000);
	});
});

describe('volumeAdjustable', () => {
	const playing = {
		onSpotify: false,
		deviceAllows: true,
		remoteDevice: false,
		pageSetsVolume: true,
	};

	it('follows the page for YouTube', () => {
		expect(volumeAdjustable(playing)).toBe(true);
		expect(volumeAdjustable({ ...playing, pageSetsVolume: false })).toBe(
			false
		);
	});

	it('follows the page for Spotify playing in this browser', () => {
		const here = { ...playing, onSpotify: true };

		expect(volumeAdjustable(here)).toBe(true);
		expect(volumeAdjustable({ ...here, pageSetsVolume: false })).toBe(
			false
		);
	});

	it('lets another Spotify device answer for itself', () => {
		const remote = {
			...playing,
			onSpotify: true,
			remoteDevice: true,
			pageSetsVolume: false,
		};

		expect(volumeAdjustable(remote)).toBe(true);
		expect(volumeAdjustable({ ...remote, deviceAllows: false })).toBe(
			false
		);
	});
});

describe('youtubeMusicPlayable (AC-2, AC-3)', () => {
	const LIST = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';
	const VIDEO = 'dQw4w9WgXcQ';
	const request = (
		changes: Partial<{
			youtubePlaylistId: string | null;
			trackId: string | null;
			youtubeMusicVideoId: string | null;
		}> = {}
	) => ({
		youtubePlaylistId: null,
		trackId: null,
		youtubeMusicVideoId: null,
		...changes,
	});

	it('offers YouTube Music to a subscriber with the album list', () => {
		const available = {
			spotify: true,
			youtube: youtubeMusicPlayable(
				request({ youtubePlaylistId: LIST }),
				true
			),
		};

		expect(available.youtube).toBe(true);
		expect(chooseSource('youtube', available, () => true)).toBe('youtube');
	});

	it('offers a track page’s YouTube Music video to a subscriber', () => {
		expect(
			youtubeMusicPlayable(
				request({ trackId: 't1', youtubeMusicVideoId: VIDEO }),
				true
			)
		).toBe(true);
	});

	it('is no source with public videos alone', () => {
		expect(youtubeMusicPlayable(request(), true)).toBe(false);
		expect(
			chooseSource(
				'youtube',
				{
					spotify: true,
					youtube: youtubeMusicPlayable(request(), true),
				},
				() => true
			)
		).toBe('spotify');
	});

	it('is no source for a non-subscriber, list or not', () => {
		expect(
			youtubeMusicPlayable(
				request({
					youtubePlaylistId: LIST,
					trackId: 't1',
					youtubeMusicVideoId: VIDEO,
				}),
				false
			)
		).toBe(false);
	});

	it('takes no track video without a track in focus, nor a bad id', () => {
		expect(
			youtubeMusicPlayable(request({ youtubeMusicVideoId: VIDEO }), true)
		).toBe(false);
		expect(
			youtubeMusicPlayable(
				request({ youtubePlaylistId: 'not a list' }),
				true
			)
		).toBe(false);
	});
});
