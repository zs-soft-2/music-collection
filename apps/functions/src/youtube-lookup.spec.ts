import { YoutubeRequestError } from './youtube-client';
import {
	InvalidYoutubeRequest,
	YoutubeLookupDeps,
	YoutubePlaylistNotFound,
	handleYoutubeLookup,
	mapYoutubeError,
	parseYoutubeLookupRequest,
	youtubeLookupPermission,
} from './youtube-lookup';

const PLAYLIST = 'OLAK5uy_kOrchidOrchidOrchidOrchidOrch';
const VIDEO = 'aaaaaaaaaaa';

function fakes() {
	const requireCaller = jest.fn().mockResolvedValue('admin-1');
	const searchPlaylists = jest.fn().mockResolvedValue([]);
	const playlistItems = jest.fn().mockResolvedValue([]);
	const searchVideos = jest.fn().mockResolvedValue([]);
	const topicChannels = jest.fn().mockResolvedValue([]);
	const searchTopicTracks = jest
		.fn()
		.mockResolvedValue({ ids: [], nextPageToken: null });
	const trackDetails = jest.fn().mockResolvedValue([]);
	const ofAlbum = jest.fn().mockResolvedValue([]);
	const write = jest.fn().mockResolvedValue(0);
	const deps: YoutubeLookupDeps = {
		requireCaller,
		youtube: {
			searchPlaylists,
			playlistItems,
			searchVideos,
			topicChannels,
			searchTopicTracks,
			trackDetails,
		},
		tracks: { ofAlbum },
		writer: { write },
	};

	return {
		deps,
		requireCaller,
		searchPlaylists,
		playlistItems,
		searchVideos,
		topicChannels,
		searchTopicTracks,
		trackDetails,
		ofAlbum,
		write,
	};
}

describe('youtubeLookupPermission (AC-7)', () => {
	it.each([
		[{ kind: 'album-match' }, 'updateAlbumEntity'],
		[{ kind: 'album-apply' }, 'updateAlbumEntity'],
		[{ kind: 'video-search', target: 'album' }, 'updateAlbumEntity'],
		[{ kind: 'video-search', target: 'track' }, 'updateTrackEntity'],
		[{ kind: 'video-search', target: 'artist' }, 'updateArtistEntity'],
		[{ kind: 'video-search' }, 'updateAlbumEntity'],
		[{ kind: 'valami' }, 'updateAlbumEntity'],
		[null, 'updateAlbumEntity'],
		['szöveg', 'updateAlbumEntity'],
	])('%j → %s', (data, permission) => {
		expect(youtubeLookupPermission(data)).toBe(permission);
	});
});

describe('handleYoutubeLookup, a jogosultság (AC-7)', () => {
	it('a fajtához illő jogosultságot kéri, még a kérés értelmezése előtt', async () => {
		const { deps, requireCaller } = fakes();

		// A kérés hibás: a jogosultság-ellenőrzésnek mégis előbb kell futnia.
		await expect(
			handleYoutubeLookup({ kind: 'video-search', target: 'track' }, deps)
		).rejects.toBeInstanceOf(InvalidYoutubeRequest);
		expect(requireCaller).toHaveBeenCalledWith('updateTrackEntity');
	});

	it('elutasított jogosultságnál semmit nem kérdez a YouTube-tól', async () => {
		const { deps, requireCaller, searchPlaylists, searchVideos } = fakes();
		const denied = new Error('permission-denied');

		requireCaller.mockRejectedValue(denied);

		await expect(
			handleYoutubeLookup(
				{ kind: 'video-search', target: 'artist', artist: 'Opeth' },
				deps
			)
		).rejects.toBe(denied);
		await expect(
			handleYoutubeLookup(
				{ kind: 'album-match', artist: 'Opeth', name: 'Orchid' },
				deps
			)
		).rejects.toBe(denied);
		expect(requireCaller).toHaveBeenNthCalledWith(1, 'updateArtistEntity');
		expect(requireCaller).toHaveBeenNthCalledWith(2, 'updateAlbumEntity');
		expect(searchPlaylists).not.toHaveBeenCalled();
		expect(searchVideos).not.toHaveBeenCalled();
	});
});

describe('parseYoutubeLookupRequest', () => {
	const invalid = (data: unknown) =>
		expect(() => parseYoutubeLookupRequest(data)).toThrow(
			InvalidYoutubeRequest
		);

	it('az album-match kérést levágott szövegekkel adja vissza', () => {
		expect(
			parseYoutubeLookupRequest({
				kind: 'album-match',
				artist: '  Opeth ',
				name: 'Orchid ',
				year: '1995',
				albumUid: 'album-1',
				playlistId: null,
			})
		).toEqual({
			kind: 'album-match',
			artist: 'Opeth',
			name: 'Orchid',
			year: 1995,
			albumUid: 'album-1',
			playlistId: null,
		});
	});

	it('a választott jelölt azonosítója 10–80 URL-biztos karakter', () => {
		const base = { kind: 'album-match', artist: 'Opeth', name: 'Orchid' };

		expect(
			parseYoutubeLookupRequest({ ...base, playlistId: 'PLabc_-1234' })
		).toMatchObject({ playlistId: 'PLabc_-1234' });
		invalid({ ...base, playlistId: 'rövid' });
		invalid({ ...base, playlistId: 'a'.repeat(81) });
		invalid({ ...base, playlistId: 'OLAK5uy_<script>aaaaaaaaaaaa' });
	});

	it('kötelező az előadó és a cím, és 200 karakternél nem hosszabb', () => {
		invalid({ kind: 'album-match', artist: ' ', name: 'Orchid' });
		invalid({ kind: 'album-match', artist: 'Opeth' });
		invalid({
			kind: 'album-match',
			artist: 'x'.repeat(201),
			name: 'Orchid',
		});
	});

	it('az album-apply csak YouTube Music-albumot és 11 karakteres videót fogad', () => {
		const base = {
			kind: 'album-apply',
			albumUid: 'album-1',
			playlistId: PLAYLIST,
			pairs: [{ trackUid: 'track-1', youtubeVideoId: VIDEO }],
		};

		expect(parseYoutubeLookupRequest(base)).toEqual(base);
		invalid({ ...base, playlistId: 'PLnemalbumnemalbumnemalbum' });
		invalid({ ...base, playlistId: 'OLAK5uy_rovid' });
		invalid({
			...base,
			pairs: [{ trackUid: 'track-1', youtubeVideoId: 'tizkarakte' }],
		});
		invalid({ ...base, pairs: [{ trackUid: '', youtubeVideoId: VIDEO }] });
		invalid({ ...base, albumUid: '' });
	});

	it('a párok száma 1 és 500 között', () => {
		const pair = { trackUid: 'track-1', youtubeVideoId: VIDEO };
		const base = {
			kind: 'album-apply',
			albumUid: 'a',
			playlistId: PLAYLIST,
		};

		invalid({ ...base, pairs: [] });
		invalid({ ...base, pairs: Array(501).fill(pair) });
		expect(() =>
			parseYoutubeLookupRequest({ ...base, pairs: Array(500).fill(pair) })
		).not.toThrow();
	});

	it('a video-search célja album, track vagy artist', () => {
		expect(
			parseYoutubeLookupRequest({
				kind: 'video-search',
				target: 'track',
				artist: 'Opeth',
				album: 'Orchid',
				track: ' Forest of October ',
			})
		).toEqual({
			kind: 'video-search',
			target: 'track',
			artist: 'Opeth',
			album: 'Orchid',
			track: 'Forest of October',
		});
		invalid({ kind: 'video-search', target: 'label', artist: 'Opeth' });
		invalid({ kind: 'video-search', target: 'artist', artist: '' });
		invalid({
			kind: 'video-search',
			target: 'album',
			artist: 'Opeth',
			album: 'x'.repeat(201),
		});
	});

	it('ismeretlen fajtára és nem objektumra hibát dob', () => {
		invalid({ kind: 'valami' });
		invalid(null);
		invalid('album-match');
	});
});

describe('mapYoutubeError (AC-8)', () => {
	it.each(['quotaExceeded', 'dailyLimitExceeded'])(
		'%s → resource-exhausted',
		(reason) => {
			expect(
				mapYoutubeError(new YoutubeRequestError(403, reason)).code
			).toBe('resource-exhausted');
		}
	);

	it('a hibás kérés invalid-argument, a hiányzó lista not-found, minden más unavailable', () => {
		expect(mapYoutubeError(new InvalidYoutubeRequest('rossz')).code).toBe(
			'invalid-argument'
		);
		expect(
			mapYoutubeError(new YoutubeRequestError(400, 'badRequest')).code
		).toBe('invalid-argument');
		expect(mapYoutubeError(new YoutubePlaylistNotFound('nincs')).code).toBe(
			'not-found'
		);
		expect(
			mapYoutubeError(new YoutubeRequestError(404, 'playlistNotFound'))
				.code
		).toBe('not-found');
		expect(mapYoutubeError(new YoutubeRequestError(500, null)).code).toBe(
			'unavailable'
		);
		expect(
			mapYoutubeError(new YoutubeRequestError(403, 'forbidden')).code
		).toBe('unavailable');
		expect(mapYoutubeError(new TypeError('fetch failed')).code).toBe(
			'unavailable'
		);
	});

	it('az üzenet fix szöveg, a YouTube üzenete nem kerül bele', () => {
		const error = new YoutubeRequestError(403, 'quotaExceeded');

		expect(mapYoutubeError(error).message).not.toContain('quotaExceeded');
		expect(
			mapYoutubeError(new Error('titkos részlet')).message
		).not.toContain('titkos');
	});
});

const ORCHID = {
	id: PLAYLIST,
	title: 'Album - Orchid',
	channel: 'Opeth - Topic',
	thumbnailUrl: null,
	itemCount: 2,
};
const ITEMS = [
	{
		videoId: 'aaaaaaaaaaa',
		position: 0,
		title: 'In Mist She Was Standing',
		durationMs: null,
		playable: true,
	},
	{
		videoId: 'bbbbbbbbbbb',
		position: 1,
		title: 'Under the Weeping Moon',
		durationMs: null,
		playable: true,
	},
];
// Törölt vagy privát elem: a helyén marad, de nem játszható (#138, T046).
const PRIVATE = {
	videoId: 'ppppppppppp',
	position: 2,
	title: 'Private video',
	durationMs: null,
	playable: false,
};
const track = (uid: string, index: number, name: string, extra = {}) => ({
	uid,
	albumUid: 'album-1',
	releaseUid: null,
	index,
	name,
	durationSec: null,
	youtubeVideoId: null,
	...extra,
});
const TRACKS = [
	track('t1', 1, 'In Mist She Was Standing'),
	track('t2', 2, 'Under the Weeping Moon'),
];

describe('handleYoutubeLookup, album-match (AC-1, AC-2, AC-3)', () => {
	const MATCH = {
		kind: 'album-match',
		artist: 'Opeth',
		name: 'Orchid',
		year: 1995,
	};

	it('egyértelmű találatnál a listát adja, mentetlen albumnál számok nélkül, és nem ír', async () => {
		const { deps, searchPlaylists, playlistItems, write } = fakes();

		searchPlaylists.mockResolvedValue([ORCHID]);

		await expect(handleYoutubeLookup(MATCH, deps)).resolves.toEqual({
			status: 'matched',
			playlistId: PLAYLIST,
			candidates: [],
			songs: null,
		});
		expect(searchPlaylists).toHaveBeenCalledWith('Opeth Orchid');
		expect(playlistItems).not.toHaveBeenCalled();
		expect(write).not.toHaveBeenCalled();
	});

	it('mentett albumnál a számokat is összeveti', async () => {
		const { deps, searchPlaylists, playlistItems, ofAlbum } = fakes();

		searchPlaylists.mockResolvedValue([ORCHID]);
		playlistItems.mockResolvedValue(ITEMS);
		ofAlbum.mockResolvedValue(TRACKS);

		const response = await handleYoutubeLookup(
			{ ...MATCH, albumUid: 'album-1' },
			deps
		);

		expect(ofAlbum).toHaveBeenCalledWith('album-1');
		expect(playlistItems).toHaveBeenCalledWith(PLAYLIST);
		expect(response).toMatchObject({
			status: 'matched',
			songs: [
				{
					trackUid: 't1',
					video: { id: 'aaaaaaaaaaa' },
					selectable: true,
				},
				{
					trackUid: 't2',
					video: { id: 'bbbbbbbbbbb' },
					selectable: true,
				},
			],
		});
	});

	it('ha a biztos találat számait nem sikerül beolvasni, a listát akkor is visszaadja, számok nélkül', async () => {
		const { deps, searchPlaylists, playlistItems, ofAlbum } = fakes();

		searchPlaylists.mockResolvedValue([ORCHID]);
		ofAlbum.mockResolvedValue(TRACKS);
		playlistItems.mockRejectedValue(new Error('quotaExceeded'));

		await expect(
			handleYoutubeLookup({ ...MATCH, albumUid: 'album-1' }, deps)
		).resolves.toEqual({
			status: 'matched',
			playlistId: PLAYLIST,
			candidates: [],
			songs: null,
		});
	});

	it('a kérésben hozott listánál a számok olvasásának hibája hiba marad', async () => {
		const { deps, playlistItems, ofAlbum } = fakes();

		ofAlbum.mockResolvedValue(TRACKS);
		playlistItems.mockRejectedValue(new Error('unavailable'));

		await expect(
			handleYoutubeLookup(
				{ ...MATCH, albumUid: 'album-1', playlistId: PLAYLIST },
				deps
			)
		).rejects.toThrow();
	});

	it('a választott jelöltnél nem keres újra', async () => {
		const { deps, searchPlaylists } = fakes();

		await expect(
			handleYoutubeLookup({ ...MATCH, playlistId: PLAYLIST }, deps)
		).resolves.toEqual({
			status: 'matched',
			playlistId: PLAYLIST,
			candidates: [],
			songs: null,
		});
		expect(searchPlaylists).not.toHaveBeenCalled();
	});

	it('közelítő találatnál jelölteket ad, számok nélkül', async () => {
		const { deps, searchPlaylists } = fakes();

		searchPlaylists.mockResolvedValue([
			{ ...ORCHID, channel: 'Opeth & Friends' },
		]);

		const response = await handleYoutubeLookup(
			{ ...MATCH, albumUid: 'album-1' },
			deps
		);

		expect(response).toMatchObject({
			status: 'unsure',
			playlistId: null,
			songs: null,
			candidates: [{ playlistId: PLAYLIST }],
		});
	});

	it('találat nélkül none', async () => {
		const { deps } = fakes();

		await expect(handleYoutubeLookup(MATCH, deps)).resolves.toEqual({
			status: 'none',
			playlistId: null,
			candidates: [],
			songs: null,
		});
	});
});

describe('handleYoutubeLookup, album-apply (AC-3)', () => {
	const APPLY = {
		kind: 'album-apply',
		albumUid: 'album-1',
		playlistId: PLAYLIST,
	};

	it('csak a saját, üres, listában szereplő párokat írja; a többi kihagyott', async () => {
		const { deps, playlistItems, ofAlbum, write } = fakes();

		playlistItems.mockResolvedValue(ITEMS);
		ofAlbum.mockResolvedValue([
			...TRACKS,
			track('t3', 3, 'Van már', { youtubeVideoId: 'ccccccccccc' }),
			track('bonus', 4, 'Ráadás', { releaseUid: 'release-1' }),
			track('idegen', 5, 'Másik album', { albumUid: 'album-2' }),
		]);
		write.mockResolvedValue(1);

		const response = await handleYoutubeLookup(
			{
				...APPLY,
				pairs: [
					{ trackUid: 't1', youtubeVideoId: 'aaaaaaaaaaa' },
					{ trackUid: 't2', youtubeVideoId: 'zzzzzzzzzzz' },
					{ trackUid: 't3', youtubeVideoId: 'bbbbbbbbbbb' },
					{ trackUid: 'bonus', youtubeVideoId: 'bbbbbbbbbbb' },
					{ trackUid: 'idegen', youtubeVideoId: 'bbbbbbbbbbb' },
					{ trackUid: 'nincs', youtubeVideoId: 'bbbbbbbbbbb' },
				],
			},
			deps
		);

		expect(write).toHaveBeenCalledWith([
			{ trackUid: 't1', youtubeVideoId: 'aaaaaaaaaaa' },
		]);
		// Az író egyet írt; a tranzakcióban közben kitöltött szám is kihagyottnak számít.
		expect(response).toEqual({ written: 1, skipped: 5 });
	});

	it('nem játszható elemre mutató párt nem ír', async () => {
		const { deps, playlistItems, ofAlbum, write } = fakes();

		playlistItems.mockResolvedValue([...ITEMS, PRIVATE]);
		ofAlbum.mockResolvedValue([...TRACKS, track('t3', 3, 'Harmadik')]);
		write.mockResolvedValue(1);

		const response = await handleYoutubeLookup(
			{
				...APPLY,
				pairs: [
					{ trackUid: 't1', youtubeVideoId: 'aaaaaaaaaaa' },
					{ trackUid: 't3', youtubeVideoId: 'ppppppppppp' },
				],
			},
			deps
		);

		expect(write).toHaveBeenCalledWith([
			{ trackUid: 't1', youtubeVideoId: 'aaaaaaaaaaa' },
		]);
		expect(response).toEqual({ written: 1, skipped: 1 });
	});

	it('csupa nem játszható elemű lista not-found', async () => {
		const { deps, playlistItems, ofAlbum, write } = fakes();

		playlistItems.mockResolvedValue([PRIVATE]);
		ofAlbum.mockResolvedValue(TRACKS);

		await expect(
			handleYoutubeLookup(
				{
					...APPLY,
					pairs: [{ trackUid: 't1', youtubeVideoId: 'ppppppppppp' }],
				},
				deps
			)
		).rejects.toBeInstanceOf(YoutubePlaylistNotFound);
		expect(write).not.toHaveBeenCalled();
	});

	it('a tranzakcióban közben kitöltött számot is kihagyottnak számolja', async () => {
		const { deps, playlistItems, ofAlbum, write } = fakes();

		playlistItems.mockResolvedValue(ITEMS);
		ofAlbum.mockResolvedValue(TRACKS);
		write.mockResolvedValue(1);

		await expect(
			handleYoutubeLookup(
				{
					...APPLY,
					pairs: [
						{ trackUid: 't1', youtubeVideoId: 'aaaaaaaaaaa' },
						{ trackUid: 't2', youtubeVideoId: 'bbbbbbbbbbb' },
					],
				},
				deps
			)
		).resolves.toEqual({ written: 1, skipped: 1 });
	});

	it('elfogadható pár nélkül nem hívja az írót', async () => {
		const { deps, playlistItems, ofAlbum, write } = fakes();

		playlistItems.mockResolvedValue(ITEMS);
		ofAlbum.mockResolvedValue(TRACKS);

		await expect(
			handleYoutubeLookup(
				{
					...APPLY,
					pairs: [{ trackUid: 't1', youtubeVideoId: 'zzzzzzzzzzz' }],
				},
				deps
			)
		).resolves.toEqual({ written: 0, skipped: 1 });
		expect(write).not.toHaveBeenCalled();
	});

	it('eltűnt vagy üres listánál, és szám nélküli albumnál not-found', async () => {
		const pairs = [{ trackUid: 't1', youtubeVideoId: 'aaaaaaaaaaa' }];
		const empty = fakes();

		empty.ofAlbum.mockResolvedValue(TRACKS);
		await expect(
			handleYoutubeLookup({ ...APPLY, pairs }, empty.deps)
		).rejects.toBeInstanceOf(YoutubePlaylistNotFound);

		const noTracks = fakes();

		noTracks.playlistItems.mockResolvedValue(ITEMS);
		await expect(
			handleYoutubeLookup({ ...APPLY, pairs }, noTracks.deps)
		).rejects.toBeInstanceOf(YoutubePlaylistNotFound);
		expect(empty.write).not.toHaveBeenCalled();
		expect(noTracks.write).not.toHaveBeenCalled();
	});
});

describe('handleYoutubeLookup, video-search (AC-4, AC-5, AC-6, AC-7)', () => {
	const VIDEO_RESULT = {
		id: 'vvvvvvvvvvv',
		title: 'Clip',
		channel: 'Opeth',
		thumbnailUrl: null,
		durationSec: 180,
		year: 2001,
	};

	it.each([
		['album', { album: 'Orchid' }, 'Opeth Orchid', 'updateAlbumEntity'],
		[
			'track',
			{ album: 'Orchid', track: 'Forest of October' },
			'Opeth Orchid Forest of October',
			'updateTrackEntity',
		],
		['artist', {}, 'Opeth', 'updateArtistEntity'],
	])(
		'%s: a kifejezés „előadó [album] [szám]”, és a cél jogosultságát kéri',
		async (target, parts, query, permission) => {
			const { deps, requireCaller, searchVideos } = fakes();

			searchVideos.mockResolvedValue([VIDEO_RESULT]);

			await expect(
				handleYoutubeLookup(
					{ kind: 'video-search', target, artist: 'Opeth', ...parts },
					deps
				)
			).resolves.toEqual({ videos: [VIDEO_RESULT] });
			expect(requireCaller).toHaveBeenCalledWith(permission);
			expect(searchVideos).toHaveBeenCalledWith(query);
		}
	);

	it('legfeljebb 10 videót ad vissza', async () => {
		const { deps, searchVideos } = fakes();

		searchVideos.mockResolvedValue(
			Array.from({ length: 12 }, (_, at) => ({
				...VIDEO_RESULT,
				id: `vvvvvvvvv${String(at).padStart(2, '0')}`,
			}))
		);

		const response = await handleYoutubeLookup(
			{ kind: 'video-search', target: 'artist', artist: 'Opeth' },
			deps
		);

		expect('videos' in response && response.videos).toHaveLength(10);
	});
});
