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
	const ofAlbum = jest.fn().mockResolvedValue([]);
	const write = jest.fn().mockResolvedValue(0);
	const deps: YoutubeLookupDeps = {
		requireCaller,
		youtube: { searchPlaylists, playlistItems, searchVideos },
		tracks: { ofAlbum },
		writer: { write },
	};

	return {
		deps,
		requireCaller,
		searchPlaylists,
		playlistItems,
		searchVideos,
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
		invalid({ kind: 'album-match', artist: 'x'.repeat(201), name: 'Orchid' });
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
		invalid({ ...base, pairs: [{ trackUid: 'track-1', youtubeVideoId: 'tizkarakte' }] });
		invalid({ ...base, pairs: [{ trackUid: '', youtubeVideoId: VIDEO }] });
		invalid({ ...base, albumUid: '' });
	});

	it('a párok száma 1 és 500 között', () => {
		const pair = { trackUid: 'track-1', youtubeVideoId: VIDEO };
		const base = { kind: 'album-apply', albumUid: 'a', playlistId: PLAYLIST };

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
		invalid({ kind: 'video-search', target: 'album', artist: 'Opeth', album: 'x'.repeat(201) });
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
		expect(mapYoutubeError(new YoutubeRequestError(400, 'badRequest')).code).toBe(
			'invalid-argument'
		);
		expect(
			mapYoutubeError(new YoutubePlaylistNotFound('nincs')).code
		).toBe('not-found');
		expect(
			mapYoutubeError(new YoutubeRequestError(404, 'playlistNotFound')).code
		).toBe('not-found');
		expect(mapYoutubeError(new YoutubeRequestError(500, null)).code).toBe(
			'unavailable'
		);
		expect(mapYoutubeError(new YoutubeRequestError(403, 'forbidden')).code).toBe(
			'unavailable'
		);
		expect(mapYoutubeError(new TypeError('fetch failed')).code).toBe(
			'unavailable'
		);
	});

	it('az üzenet fix szöveg, a YouTube üzenete nem kerül bele', () => {
		const error = new YoutubeRequestError(403, 'quotaExceeded');

		expect(mapYoutubeError(error).message).not.toContain('quotaExceeded');
		expect(mapYoutubeError(new Error('titkos részlet')).message).not.toContain(
			'titkos'
		);
	});
});
