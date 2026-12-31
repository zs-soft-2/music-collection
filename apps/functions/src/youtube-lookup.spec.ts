import { TopicVideoDetails, YoutubeRequestError } from './youtube-client';
import {
	xentrixAlliedSearch,
	xentrixAlliedVideos,
} from './youtube-topic.fixture';
import {
	InvalidYoutubeRequest,
	YoutubeLookupDeps,
	YoutubePlaylistNotFound,
	handleYoutubeLookup,
	mapYoutubeError,
	parseYoutubeLookupRequest,
	rankVideoResults,
	scoreVideoResult,
	youtubeLookupPermission,
	youtubeTrackRecordOf,
} from './youtube-lookup';
import type { YoutubeVideoSearchRequest } from './youtube-lookup';
import type { YoutubeVideo } from './youtube-client';

const PLAYLIST = 'OLAK5uy_kOrchidOrchidOrchidOrchidOrch';
const VIDEO = 'aaaaaaaaaaa';

function fakes() {
	const requireCaller = jest.fn().mockResolvedValue('admin-1');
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
		const { deps, requireCaller, topicChannels, searchVideos } = fakes();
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
		expect(topicChannels).not.toHaveBeenCalled();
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
			source: null,
		});
	});

	it('a választott jelölt azonosítója 10–80 URL-biztos karakter', () => {
		const base = { kind: 'album-match', artist: 'Opeth', name: 'Orchid' };

		expect(
			parseYoutubeLookupRequest({ ...base, playlistId: 'PLabc_-1234' })
		).toMatchObject({
			source: { kind: 'playlist', playlistId: 'PLabc_-1234' },
		});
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
			pairs: [{ trackUid: 'track-1', youtubeMusicVideoId: VIDEO }],
		};

		expect(parseYoutubeLookupRequest(base)).toEqual({
			kind: 'album-apply',
			albumUid: 'album-1',
			source: { kind: 'playlist', playlistId: PLAYLIST },
			pairs: base.pairs,
		});
		invalid({ ...base, playlistId: 'PLnemalbumnemalbumnemalbum' });
		invalid({ ...base, playlistId: 'OLAK5uy_rovid' });
		invalid({
			...base,
			pairs: [{ trackUid: 'track-1', youtubeMusicVideoId: 'tizkarakte' }],
		});
		invalid({
			...base,
			pairs: [{ trackUid: '', youtubeMusicVideoId: VIDEO }],
		});
		invalid({ ...base, albumUid: '' });
	});

	it('a pár a youtubeMusicVideoId nevet viszi; a régi youtubeVideoId érvénytelen (#145, AC-4)', () => {
		const base = {
			kind: 'album-apply',
			albumUid: 'album-1',
			playlistId: PLAYLIST,
		};

		expect(() =>
			parseYoutubeLookupRequest({
				...base,
				pairs: [{ trackUid: 'track-1', youtubeMusicVideoId: VIDEO }],
			})
		).not.toThrow();
		invalid({
			...base,
			pairs: [{ trackUid: 'track-1', youtubeVideoId: VIDEO }],
		});
	});

	it('a párok száma 1 és 500 között', () => {
		const pair = { trackUid: 'track-1', youtubeMusicVideoId: VIDEO };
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
			durationSec: null,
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

	it('a video-search a pozitív számot olvassa hossznak, mást null-nak (#151)', () => {
		const withDuration = parseYoutubeLookupRequest({
			kind: 'video-search',
			target: 'track',
			artist: 'Opeth',
			track: 'Harvest',
			durationSec: 365,
		});
		const withoutDuration = parseYoutubeLookupRequest({
			kind: 'video-search',
			target: 'track',
			artist: 'Opeth',
			track: 'Harvest',
			durationSec: 0,
		});

		expect(
			withDuration.kind === 'video-search' && withDuration.durationSec
		).toBe(365);
		expect(
			withoutDuration.kind === 'video-search' &&
				withoutDuration.durationSec
		).toBeNull();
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
	youtubeMusicVideoId: null,
	...extra,
});
const TRACKS = [
	track('t1', 1, 'In Mist She Was Standing'),
	track('t2', 2, 'Under the Weeping Moon'),
];

describe('handleYoutubeLookup, album-match a megadott listával (#138)', () => {
	const MATCH = {
		kind: 'album-match',
		artist: 'Opeth',
		name: 'Orchid',
		year: 1995,
	};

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
		const { deps, topicChannels } = fakes();

		await expect(
			handleYoutubeLookup({ ...MATCH, playlistId: PLAYLIST }, deps)
		).resolves.toEqual({
			status: 'matched',
			source: { kind: 'playlist', playlistId: PLAYLIST },
			playlistId: PLAYLIST,
			candidates: [],
			songs: null,
		});
		expect(topicChannels).not.toHaveBeenCalled();
	});
});

describe('handleYoutubeLookup, a Topic-útvonal (#146, AC-2, AC-4)', () => {
	const XENTRIX = 'UCNyfN_GOddzaxl50rXt14Yw';
	const XENTRIX_2 = 'UCZR138nxEwNUwTICempwWOA';
	const ALLIED = 'Allied with the Enemy';
	const MATCH = {
		kind: 'album-match',
		artist: 'Xentrix',
		name: ALLIED,
		year: 2019,
	};
	const IDS = xentrixAlliedSearch.items.map((item) => item.id.videoId);
	const DETAILS: TopicVideoDetails[] = xentrixAlliedVideos.items.map(
		(video) => ({
			videoId: video.id,
			title: video.snippet.title,
			description: video.snippet.description,
			channelId: video.snippet.channelId,
			channel: video.snippet.channelTitle,
			thumbnailUrl: video.snippet.thumbnails.high?.url ?? null,
			durationMs: null,
			embeddable: video.status.embeddable === true,
		})
	);
	const alliedTitles = DETAILS.filter((detail) =>
		detail.description.includes(`\n\n${ALLIED}\n\n`)
	).map((detail) => detail.title);
	const OWN = alliedTitles.map((title, at) =>
		track(`t${at + 1}`, at + 1, title)
	);
	const channel = (id: string) => ({ id, title: 'Xentrix - Topic' });
	const detail = (
		videoId: string,
		title: string,
		album: string,
		channelId = XENTRIX
	): TopicVideoDetails => ({
		videoId,
		title,
		description: `Provided to YouTube by Listenable records\n\n${title} · Xentrix\n\n${album}\n\n℗ Xentrix`,
		channelId,
		channel: 'Xentrix - Topic',
		thumbnailUrl: null,
		durationMs: null,
		embeddable: true,
	});

	function xentrix() {
		const all = fakes();

		all.topicChannels.mockResolvedValue([
			channel(XENTRIX),
			channel(XENTRIX_2),
		]);
		all.searchTopicTracks.mockResolvedValue({
			ids: IDS,
			nextPageToken: null,
		});
		all.trackDetails.mockResolvedValue(DETAILS);

		return all;
	}

	it('a mért válaszra egyértelmű találat, 201 egységből, írás nélkül (AC-2, AC-4)', async () => {
		const { deps, topicChannels, searchTopicTracks, trackDetails, write } =
			xentrix();

		await expect(handleYoutubeLookup(MATCH, deps)).resolves.toEqual({
			status: 'matched',
			source: { kind: 'topic', channelId: XENTRIX, album: ALLIED },
			playlistId: null,
			candidates: [],
			songs: null,
		});
		expect(topicChannels).toHaveBeenCalledWith('Xentrix');
		// Egy csatornakeresés + egy keresés a csatornán + egy videos.list: 100 + 100 + 1.
		expect(searchTopicTracks).toHaveBeenCalledTimes(1);
		expect(searchTopicTracks).toHaveBeenCalledWith(XENTRIX, ALLIED, null);
		expect(trackDetails).toHaveBeenCalledTimes(1);
		expect(trackDetails).toHaveBeenCalledWith(IDS);
		expect(write).not.toHaveBeenCalled();
	});

	it('mentett albumnál a számokat cím szerint párosítja (AC-2)', async () => {
		const { deps, ofAlbum } = xentrix();

		ofAlbum.mockResolvedValue(OWN);

		const response = await handleYoutubeLookup(
			{ ...MATCH, albumUid: 'album-1' },
			deps
		);

		expect(ofAlbum).toHaveBeenCalledWith('album-1');
		expect(alliedTitles).toHaveLength(10);
		expect(response).toMatchObject({ status: 'matched' });
		expect(
			(
				response as { songs: { video: { title: string } | null }[] }
			).songs.map((song) => song.video?.title)
		).toEqual(alliedTitles);
	});

	it('második oldalt csak mentett albumnál kér, ha kevesebb számot talált, mint amennyi az albumé (AC-4)', async () => {
		const saved = xentrix();

		saved.ofAlbum.mockResolvedValue([
			...OWN,
			track('t11', 11, 'Bonus One'),
			track('t12', 12, 'Bonus Two'),
		]);
		saved.searchTopicTracks
			.mockResolvedValueOnce({ ids: IDS, nextPageToken: 'P2' })
			.mockResolvedValueOnce({
				ids: ['bonusbonus1'],
				nextPageToken: 'P3',
			});
		saved.trackDetails
			.mockResolvedValueOnce(DETAILS)
			.mockResolvedValueOnce([
				detail('bonusbonus1', 'Bonus One', ALLIED),
			]);

		const response = await handleYoutubeLookup(
			{ ...MATCH, albumUid: 'album-1' },
			saved.deps
		);

		expect(saved.searchTopicTracks).toHaveBeenCalledTimes(2);
		expect(saved.searchTopicTracks).toHaveBeenLastCalledWith(
			XENTRIX,
			ALLIED,
			'P2'
		);
		expect(response).toMatchObject({ status: 'matched' });
		expect(
			(
				response as { songs: { trackUid: string; video: unknown }[] }
			).songs.find((song) => song.trackUid === 't11')?.video
		).toEqual({ id: 'bonusbonus1', title: 'Bonus One' });

		const unsaved = xentrix();

		unsaved.searchTopicTracks.mockResolvedValue({
			ids: IDS,
			nextPageToken: 'P2',
		});
		await handleYoutubeLookup(MATCH, unsaved.deps);
		expect(unsaved.searchTopicTracks).toHaveBeenCalledTimes(1);
	});

	it('az első csatornán nincs meg, a másodikon igen: a második a találat', async () => {
		const { deps, topicChannels, searchTopicTracks } = xentrix();

		topicChannels.mockResolvedValue([channel(XENTRIX_2), channel(XENTRIX)]);
		searchTopicTracks
			.mockResolvedValueOnce({ ids: [], nextPageToken: null })
			.mockResolvedValueOnce({ ids: IDS, nextPageToken: null });

		await expect(handleYoutubeLookup(MATCH, deps)).resolves.toMatchObject({
			status: 'matched',
			source: { kind: 'topic', channelId: XENTRIX, album: ALLIED },
		});
		expect(searchTopicTracks).toHaveBeenCalledTimes(2);
	});

	it('biztos találat nélkül a két csatorna jelöltjeit egy listában adja, a legjobbtól, legfeljebb 5-öt', async () => {
		const { deps, searchTopicTracks, trackDetails } = xentrix();
		const deluxe = `${ALLIED} (Deluxe Edition)`;

		searchTopicTracks
			.mockResolvedValueOnce({
				ids: ['deluxe00001'],
				nextPageToken: null,
			})
			.mockResolvedValueOnce({
				ids: ['live0000001'],
				nextPageToken: null,
			});
		trackDetails
			.mockResolvedValueOnce([detail('deluxe00001', 'Song', deluxe)])
			.mockResolvedValueOnce([
				detail('live0000001', 'Song', `${ALLIED} (Live)`, XENTRIX_2),
			]);

		const response = (await handleYoutubeLookup(MATCH, deps)) as {
			status: string;
			candidates: { source: { channelId: string }; score: number }[];
		};

		expect(response.status).toBe('unsure');
		expect(response.candidates.length).toBeGreaterThan(0);
		expect(response.candidates.length).toBeLessThanOrEqual(5);
		expect(response.candidates[0]).toMatchObject({
			source: { kind: 'topic', channelId: XENTRIX, album: deluxe },
			playlistId: null,
		});
		const scores = response.candidates.map((candidate) => candidate.score);
		expect(scores).toEqual([...scores].sort((a, b) => b - a));
	});

	it('Topic-csatorna nélkül, vagy ha egy album sora sem illik, none (FR-003)', async () => {
		const none = fakes();

		await expect(handleYoutubeLookup(MATCH, none.deps)).resolves.toEqual({
			status: 'none',
			source: null,
			playlistId: null,
			candidates: [],
			songs: null,
		});
		expect(none.searchTopicTracks).not.toHaveBeenCalled();

		const other = xentrix();

		other.trackDetails.mockResolvedValue(
			DETAILS.filter((item) => !alliedTitles.includes(item.title))
		);
		await expect(
			handleYoutubeLookup(MATCH, other.deps)
		).resolves.toMatchObject({ status: 'none', candidates: [] });
	});

	it('a kimerült kvóta bármelyik lépésnél resource-exhausted marad (REQ-YT-009)', async () => {
		const quota = new YoutubeRequestError(403, 'quotaExceeded');

		for (const step of [
			'topicChannels',
			'searchTopicTracks',
			'trackDetails',
		] as const) {
			const all = xentrix();

			all[step].mockRejectedValue(quota);

			const error = await handleYoutubeLookup(MATCH, all.deps).catch(
				(caught: unknown) => caught
			);

			expect(mapYoutubeError(error).code).toBe('resource-exhausted');
		}
	});

	it('ha a saját számok olvasása nem sikerül, a találat megmarad, számok nélkül', async () => {
		const { deps, ofAlbum } = xentrix();

		ofAlbum.mockRejectedValue(new Error('unavailable'));

		await expect(
			handleYoutubeLookup({ ...MATCH, albumUid: 'album-1' }, deps)
		).resolves.toMatchObject({
			status: 'matched',
			source: { kind: 'topic', channelId: XENTRIX, album: ALLIED },
			songs: null,
		});
	});

	it('megadott Topic-forrásnál nem keres csatornát, csak az album sorát olvassa', async () => {
		const { deps, topicChannels, searchTopicTracks, ofAlbum } = xentrix();
		const source = { kind: 'topic', channelId: XENTRIX, album: ALLIED };

		ofAlbum.mockResolvedValue(OWN);

		const response = await handleYoutubeLookup(
			{ ...MATCH, albumUid: 'album-1', source },
			deps
		);

		expect(topicChannels).not.toHaveBeenCalled();
		expect(searchTopicTracks).toHaveBeenCalledWith(XENTRIX, ALLIED, null);
		expect(response).toMatchObject({
			status: 'matched',
			source,
			candidates: [],
			songs: expect.arrayContaining([
				expect.objectContaining({ trackUid: 't1', selectable: true }),
			]),
		});
	});

	it('a Topic-találathoz a YouTube Music keresőjéből a listát is visszaadja', async () => {
		const { deps } = xentrix();
		const albumPlaylist = jest
			.fn()
			.mockResolvedValue('OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I');

		const response = await handleYoutubeLookup(MATCH, {
			...deps,
			youtubeMusic: { albumPlaylist },
		});

		expect(albumPlaylist).toHaveBeenCalledWith('Xentrix', ALLIED);
		expect(response).toMatchObject({
			status: 'matched',
			playlistId: 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I',
		});
	});

	it('megadott Topic-forrásnál is visszaadja a listát', async () => {
		const { deps } = xentrix();
		const source = { kind: 'topic', channelId: XENTRIX, album: ALLIED };
		const albumPlaylist = jest
			.fn()
			.mockResolvedValue('OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I');

		const response = await handleYoutubeLookup(
			{ ...MATCH, source },
			{ ...deps, youtubeMusic: { albumPlaylist } }
		);

		expect(response).toMatchObject({
			status: 'matched',
			playlistId: 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I',
		});
	});

	describe('a talált lista párosít (#150)', () => {
		const LEGACY = 'OLAK5uy_nfFXMoRXbZq8xQgQqdgjNixOZjNWlMrOs';
		// A Testament – The Legacy esete: az 5. szám a katalógusban
		// rövidítés, a YouTube Musicon kiírt cím.
		const own = [
			track('t1', 1, 'Raging Waters', { durationSec: 270 }),
			track('t2', 2, 'C.O.T.L.O.D.', { durationSec: 148 }),
			track('t3', 3, 'First Strike Is Deadly', { durationSec: 221 }),
		];
		const items = [
			{
				videoId: 'rrrrrrrrrrr',
				position: 0,
				title: 'Raging Waters',
				durationMs: 271000,
				playable: true,
			},
			{
				videoId: 'ccccccccccc',
				position: 1,
				title: 'Curse of the Legions of Death',
				durationMs: 150000,
				playable: true,
			},
			{
				videoId: 'fffffffffff',
				position: 2,
				title: 'First Strike Is Deadly',
				durationMs: 222000,
				playable: true,
			},
		];
		const titles = (response: unknown) =>
			(
				response as { songs: { video: { title: string } | null }[] }
			).songs.map((song) => song.video?.title ?? null);

		function withList() {
			const all = xentrix();
			all.ofAlbum.mockResolvedValue(own);
			const albumPlaylist = jest.fn().mockResolvedValue(LEGACY);

			return {
				...all,
				albumPlaylist,
				deps: { ...all.deps, youtubeMusic: { albumPlaylist } },
			};
		}

		it('a címeltérő szám a helye és a hossza alapján párt kap (AC-1)', async () => {
			const { deps, playlistItems } = withList();
			playlistItems.mockResolvedValue(items);

			const response = await handleYoutubeLookup(
				{ ...MATCH, albumUid: 'album-1' },
				deps
			);

			expect(playlistItems).toHaveBeenCalledWith(LEGACY);
			expect(titles(response)).toEqual([
				'Raging Waters',
				'Curse of the Legions of Death',
				'First Strike Is Deadly',
			]);
		});

		it('olvashatatlan listánál a Topic-számok cím szerinti párosítása marad (AC-2)', async () => {
			const { deps, playlistItems } = withList();
			playlistItems.mockRejectedValue(
				new YoutubeRequestError(404, 'playlistNotFound')
			);

			const response = await handleYoutubeLookup(
				{ ...MATCH, albumUid: 'album-1' },
				deps
			);

			expect(response).toMatchObject({
				status: 'matched',
				playlistId: LEGACY,
			});
			// A Topic-albumban nincs ilyen című szám: cím szerint egy sem párosul.
			expect(titles(response)).toEqual([null, null, null]);
		});

		it('a lista olvasásakor kimerült kvóta hiba marad', async () => {
			const { deps, playlistItems } = withList();
			playlistItems.mockRejectedValue(
				new YoutubeRequestError(403, 'quotaExceeded')
			);

			await expect(
				handleYoutubeLookup({ ...MATCH, albumUid: 'album-1' }, deps)
			).rejects.toBeInstanceOf(YoutubeRequestError);
		});
	});

	it('ha a YouTube Music keresője hibázik, a találat lista nélkül megmarad', async () => {
		const { deps } = xentrix();
		const albumPlaylist = jest.fn().mockRejectedValue(new Error('down'));

		const response = await handleYoutubeLookup(MATCH, {
			...deps,
			youtubeMusic: { albumPlaylist },
		});

		expect(response).toMatchObject({ status: 'matched', playlistId: null });
	});

	it('megadott Topic-forrásnál, ha az album sora eltűnt, not-found', async () => {
		const { deps, trackDetails } = xentrix();

		trackDetails.mockResolvedValue([]);

		const error = await handleYoutubeLookup(
			{
				...MATCH,
				source: { kind: 'topic', channelId: XENTRIX, album: ALLIED },
			},
			deps
		).catch((caught: unknown) => caught);

		expect(error).toBeInstanceOf(YoutubePlaylistNotFound);
	});

	describe('a forrás értelmezése', () => {
		const base = { kind: 'album-match', artist: 'Xentrix', name: ALLIED };
		const invalid = (data: unknown) =>
			expect(() => parseYoutubeLookupRequest(data)).toThrow(
				InvalidYoutubeRequest
			);

		it('a Topic-forrás csatornája UC + 22 karakter, az album sora 1–200 karakter, levágva', () => {
			expect(
				parseYoutubeLookupRequest({
					...base,
					source: {
						kind: 'topic',
						channelId: XENTRIX,
						album: `  ${ALLIED} `,
					},
				})
			).toMatchObject({
				source: { kind: 'topic', channelId: XENTRIX, album: ALLIED },
			});
			invalid({
				...base,
				source: { kind: 'topic', channelId: 'UCrovid', album: ALLIED },
			});
			invalid({
				...base,
				source: { kind: 'topic', channelId: XENTRIX, album: ' ' },
			});
			invalid({
				...base,
				source: {
					kind: 'topic',
					channelId: XENTRIX,
					album: 'x'.repeat(201),
				},
			});
			invalid({ ...base, source: { kind: 'valami' } });
		});

		it('a régi playlistId lista-forrásnak számít', () => {
			expect(
				parseYoutubeLookupRequest({ ...base, playlistId: PLAYLIST })
			).toMatchObject({
				source: { kind: 'playlist', playlistId: PLAYLIST },
			});
		});
	});

	describe('album-apply Topic-forrással', () => {
		const APPLY = {
			kind: 'album-apply',
			albumUid: 'album-1',
			source: { kind: 'topic', channelId: XENTRIX, album: ALLIED },
		};

		it('csak a csatorna ezen albumának videóját írja a saját, üres számra; a többi kihagyott', async () => {
			const { deps, trackDetails, ofAlbum, write } = xentrix();

			ofAlbum.mockResolvedValue([
				track('t1', 1, 'Allied with the Enemy'),
				track('t2', 2, 'Dark Enemy'),
				track('t3', 3, 'Rip Saw', {
					youtubeMusicVideoId: 'already0001',
				}),
				track('t4', 4, 'Bonus', { releaseUid: 'release-1' }),
				track('t5', 5, 'Other channel'),
			]);
			trackDetails.mockResolvedValue([
				...DETAILS,
				detail('otherchan01', 'Other channel', ALLIED, XENTRIX_2),
			]);
			write.mockImplementation(
				async (writes: unknown[]) => writes.length
			);

			const result = await handleYoutubeLookup(
				{
					...APPLY,
					pairs: [
						{ trackUid: 't1', youtubeMusicVideoId: '1DqYtjsVoUE' },
						// A Shattered Existence albumé.
						{ trackUid: 't2', youtubeMusicVideoId: 'gH9-OUpRTS0' },
						{ trackUid: 't3', youtubeMusicVideoId: '2yYDdqO7A7k' },
						{ trackUid: 't4', youtubeMusicVideoId: '7MOkFL0Gnmc' },
						{ trackUid: 't5', youtubeMusicVideoId: 'otherchan01' },
					],
				},
				deps
			);

			expect(trackDetails).toHaveBeenCalledTimes(1);
			expect(write).toHaveBeenCalledWith([
				{ trackUid: 't1', youtubeMusicVideoId: '1DqYtjsVoUE' },
			]);
			expect(result).toEqual({ written: 1, skipped: 4 });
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
			track('t3', 3, 'Van már', { youtubeMusicVideoId: 'ccccccccccc' }),
			track('bonus', 4, 'Ráadás', { releaseUid: 'release-1' }),
			track('idegen', 5, 'Másik album', { albumUid: 'album-2' }),
		]);
		write.mockResolvedValue(1);

		const response = await handleYoutubeLookup(
			{
				...APPLY,
				pairs: [
					{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
					{ trackUid: 't2', youtubeMusicVideoId: 'zzzzzzzzzzz' },
					{ trackUid: 't3', youtubeMusicVideoId: 'bbbbbbbbbbb' },
					{ trackUid: 'bonus', youtubeMusicVideoId: 'bbbbbbbbbbb' },
					{ trackUid: 'idegen', youtubeMusicVideoId: 'bbbbbbbbbbb' },
					{ trackUid: 'nincs', youtubeMusicVideoId: 'bbbbbbbbbbb' },
				],
			},
			deps
		);

		expect(write).toHaveBeenCalledWith([
			{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
		]);
		// Az író egyet írt; a tranzakcióban közben kitöltött szám is kihagyottnak számít.
		expect(response).toEqual({ written: 1, skipped: 5 });
	});

	it('a nyilvános videó nem akadály: csak a YouTube Music-azonosító számít (#145, AC-1)', async () => {
		const { deps, playlistItems, ofAlbum, write } = fakes();

		playlistItems.mockResolvedValue(ITEMS);
		ofAlbum.mockResolvedValue([TRACKS[0]]);
		write.mockResolvedValue(1);

		const response = await handleYoutubeLookup(
			{
				...APPLY,
				pairs: [{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' }],
			},
			deps
		);

		expect(write).toHaveBeenCalledWith([
			{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
		]);
		expect(response).toEqual({ written: 1, skipped: 0 });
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
					{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
					{ trackUid: 't3', youtubeMusicVideoId: 'ppppppppppp' },
				],
			},
			deps
		);

		expect(write).toHaveBeenCalledWith([
			{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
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
					pairs: [
						{ trackUid: 't1', youtubeMusicVideoId: 'ppppppppppp' },
					],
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
						{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' },
						{ trackUid: 't2', youtubeMusicVideoId: 'bbbbbbbbbbb' },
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
					pairs: [
						{ trackUid: 't1', youtubeMusicVideoId: 'zzzzzzzzzzz' },
					],
				},
				deps
			)
		).resolves.toEqual({ written: 0, skipped: 1 });
		expect(write).not.toHaveBeenCalled();
	});

	it('eltűnt vagy üres listánál, és szám nélküli albumnál not-found', async () => {
		const pairs = [{ trackUid: 't1', youtubeMusicVideoId: 'aaaaaaaaaaa' }];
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

	it('legfeljebb 15 videót ad vissza', async () => {
		const { deps, searchVideos } = fakes();

		searchVideos.mockResolvedValue(
			Array.from({ length: 20 }, (_, at) => ({
				...VIDEO_RESULT,
				id: `vvvvvvvvv${String(at).padStart(2, '0')}`,
			}))
		);

		const response = await handleYoutubeLookup(
			{ kind: 'video-search', target: 'artist', artist: 'Opeth' },
			deps
		);

		expect('videos' in response && response.videos).toHaveLength(15);
	});
});

describe('videójelöltek rangsorolása (#151)', () => {
	const video = (over: Partial<YoutubeVideo>): YoutubeVideo => ({
		id: 'vvvvvvvvvvv',
		title: '',
		channel: '',
		thumbnailUrl: null,
		durationSec: null,
		year: null,
		...over,
	});

	const request = (
		over: Partial<YoutubeVideoSearchRequest>
	): YoutubeVideoSearchRequest => ({
		kind: 'video-search',
		target: 'track',
		artist: 'Opeth',
		album: null,
		track: null,
		durationSec: null,
		...over,
	});

	it('a címben megtalált keresett szavak pontot érnek', () => {
		const match = scoreVideoResult(
			video({ title: 'Opeth - Harvest' }),
			request({ track: 'Harvest' })
		);
		const miss = scoreVideoResult(
			video({ title: 'Totally unrelated clip' }),
			request({ track: 'Harvest' })
		);

		expect(match).toBeGreaterThan(miss);
	});

	it('a „- Topic” csatorna a sima csatorna elé kerül', () => {
		const topic = scoreVideoResult(
			video({ title: 'Harvest', channel: 'Opeth - Topic' }),
			request({ track: 'Harvest' })
		);
		const plain = scoreVideoResult(
			video({ title: 'Harvest', channel: 'Some Fan' }),
			request({ track: 'Harvest' })
		);

		expect(topic).toBeGreaterThan(plain);
	});

	it('a nem kért zajos címszó (reaction, live, cover) levon', () => {
		const clean = scoreVideoResult(
			video({ title: 'Opeth - Harvest' }),
			request({ track: 'Harvest' })
		);
		const noisy = scoreVideoResult(
			video({ title: 'Opeth - Harvest (REACTION)' }),
			request({ track: 'Harvest' })
		);

		expect(noisy).toBeLessThan(clean);
	});

	it('a keresett „Live” címszót nem bünteti', () => {
		const wanted = scoreVideoResult(
			video({ title: 'Opeth - Ghost of Perdition (Live)' }),
			request({ track: 'Ghost of Perdition Live' })
		);
		const notWanted = scoreVideoResult(
			video({ title: 'Opeth - Ghost of Perdition (Live)' }),
			request({ track: 'Ghost of Perdition' })
		);

		expect(wanted).toBeGreaterThan(notWanted);
	});

	it('a szám hosszához közeli videó előrébb kerül', () => {
		const close = scoreVideoResult(
			video({ title: 'Opeth - Harvest', durationSec: 365 }),
			request({ track: 'Harvest', durationSec: 360 })
		);
		const far = scoreVideoResult(
			video({ title: 'Opeth - Harvest', durationSec: 900 }),
			request({ track: 'Harvest', durationSec: 360 })
		);

		expect(close).toBeGreaterThan(far);
	});

	it('a jobb jelöltet előre, a holtversenyt az eredeti sorrend dönti', () => {
		const req = request({ track: 'Harvest' });
		const ranked = rankVideoResults(
			[
				video({ id: 'noisexxxxxx', title: 'Harvest reaction' }),
				video({
					id: 'officialxxx',
					title: 'Opeth - Harvest',
					channel: 'Opeth - Topic',
				}),
				video({ id: 'tie1xxxxxxx', title: 'random' }),
				video({ id: 'tie2xxxxxxx', title: 'random' }),
			],
			req
		);

		const order = ranked.map((entry) => entry.id);

		expect(order[0]).toBe('officialxxx');
		// A két azonos pontú találat az eredeti sorrendjében marad.
		expect(order.indexOf('tie1xxxxxxx')).toBeLessThan(
			order.indexOf('tie2xxxxxxx')
		);
	});
});

describe('youtubeTrackRecordOf (#145, AC-2)', () => {
	it('a régi számon a hiányzó youtubeMusicVideoId null', () => {
		expect(
			youtubeTrackRecordOf('t1', {
				albumUid: 'album-1',
				index: 3,
				name: 'Bad Blood',
				durationSec: 201,
				youtubeVideoId: 'publicvideo',
			})
		).toEqual({
			uid: 't1',
			albumUid: 'album-1',
			releaseUid: null,
			index: 3,
			name: 'Bad Blood',
			durationSec: 201,
			youtubeMusicVideoId: null,
		});
	});

	it('az üres értéket null-nak, a kitöltöttet magának olvassa', () => {
		expect(
			youtubeTrackRecordOf('t1', { youtubeMusicVideoId: '  ' })
				.youtubeMusicVideoId
		).toBeNull();
		expect(
			youtubeTrackRecordOf('t1', { youtubeMusicVideoId: 'aaaaaaaaaaa' })
				.youtubeMusicVideoId
		).toBe('aaaaaaaaaaa');
	});

	it('a nyilvános videót nem olvassa', () => {
		expect(
			youtubeTrackRecordOf('t1', { youtubeVideoId: 'publicvideo' })
		).not.toHaveProperty('youtubeVideoId');
	});
});
