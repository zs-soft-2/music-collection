import {
	YoutubeFetch,
	YoutubeRequestError,
	YoutubeResponse,
	createYoutubeClient,
	parseIsoDuration,
} from './youtube-client';

const KEY = 'secret-api-key';

function response(status: number, body: unknown = {}): YoutubeResponse {
	return {
		status,
		ok: status >= 200 && status < 300,
		json: async () => body,
	};
}

/** A válasz a kért végpont neve szerint jön, sorban, ha egy végpont többször kell. */
function setup(routes: Record<string, YoutubeResponse[]>) {
	const queues = Object.fromEntries(
		Object.entries(routes).map(([name, list]) => [name, [...list]])
	);
	const fetch = jest.fn<ReturnType<YoutubeFetch>, Parameters<YoutubeFetch>>(
		async (url) => {
			const name = new URL(url).pathname.split('/').pop() ?? '';
			const next = queues[name]?.shift();

			if (!next) throw new Error(`váratlan kérés: ${url}`);

			return next;
		}
	);
	const client = createYoutubeClient({ apiKey: KEY, fetch });
	const calls = () => fetch.mock.calls.map(([url]) => new URL(url));

	return { client, fetch, calls };
}

const thumbs = (id: string) => ({
	default: { url: `https://i.ytimg.com/vi/${id}/default.jpg` },
	medium: { url: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` },
});

const ORCHID = 'OLAK5uy_kOrchidOrchidOrchidOrchidOrch';

describe('searchPlaylists', () => {
	it('a kulccsal keres, és csak a YouTube Music-albumokat tartja meg', async () => {
		const { client, calls } = setup({
			search: [
				response(200, {
					items: [
						{
							id: { kind: 'youtube#playlist', playlistId: ORCHID },
							snippet: {
								title: 'Album - Orchid',
								channelTitle: 'Opeth - Topic',
								thumbnails: thumbs('a'),
							},
						},
						{
							id: { kind: 'youtube#playlist', playlistId: 'PLfanmade123' },
							snippet: { title: 'Orchid full album', channelTitle: 'fan' },
						},
					],
				}),
			],
			playlists: [
				response(200, {
					items: [{ id: ORCHID, contentDetails: { itemCount: 7 } }],
				}),
			],
		});

		const result = await client.searchPlaylists('Opeth Orchid');

		expect(result).toEqual([
			{
				id: ORCHID,
				title: 'Album - Orchid',
				channel: 'Opeth - Topic',
				thumbnailUrl: 'https://i.ytimg.com/vi/a/mqdefault.jpg',
				itemCount: 7,
			},
		]);

		const [search, playlists] = calls();

		expect(search.origin + search.pathname).toBe(
			'https://www.googleapis.com/youtube/v3/search'
		);
		expect(search.searchParams.get('key')).toBe(KEY);
		expect(search.searchParams.get('type')).toBe('playlist');
		expect(search.searchParams.get('part')).toBe('snippet');
		expect(search.searchParams.get('maxResults')).toBe('10');
		expect(search.searchParams.get('q')).toBe('Opeth Orchid');
		expect(playlists.searchParams.get('id')).toBe(ORCHID);
		expect(playlists.searchParams.get('part')).toBe('contentDetails');
		// Az id-alapú kérés nem kap maxResults-ot: a YouTube ezt nem támogatja (#138, T048).
		expect(playlists.searchParams.has('maxResults')).toBe(false);
	});

	it('albumlista nélkül nem kérdez tovább', async () => {
		const { client, fetch } = setup({
			search: [response(200, { items: [] })],
		});

		await expect(client.searchPlaylists('x')).resolves.toEqual([]);
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});

describe('playlistItems', () => {
	it('végiglapozza a listát, és a videók hosszát is kitölti', async () => {
		const item = (videoId: string, position: number, title: string) => ({
			snippet: { title, position, resourceId: { videoId } },
		});
		const { client, calls } = setup({
			playlistItems: [
				response(200, {
					items: [item('aaaaaaaaaaa', 0, 'In Mist She Was Standing')],
					nextPageToken: 'P2',
				}),
				response(200, {
					items: [
						item('bbbbbbbbbbb', 1, 'Under the Weeping Moon'),
						{ snippet: { title: 'Deleted video', position: 2, resourceId: {} } },
					],
				}),
			],
			videos: [
				response(200, {
					items: [
						{ id: 'aaaaaaaaaaa', contentDetails: { duration: 'PT14M9S' } },
						{ id: 'bbbbbbbbbbb', contentDetails: { duration: 'PT4M13S' } },
					],
				}),
			],
		});

		const items = await client.playlistItems(ORCHID);

		expect(items).toEqual([
			{
				videoId: 'aaaaaaaaaaa',
				title: 'In Mist She Was Standing',
				position: 0,
				durationMs: 849_000,
				playable: true,
			},
			{
				videoId: 'bbbbbbbbbbb',
				title: 'Under the Weeping Moon',
				position: 1,
				durationMs: 253_000,
				playable: true,
			},
			// Az azonosító nélküli elem a helyén marad, nem játszhatóként.
			{
				videoId: null,
				title: 'Deleted video',
				position: 2,
				durationMs: null,
				playable: false,
			},
		]);

		const [first, second, videos] = calls();

		expect(first.searchParams.get('playlistId')).toBe(ORCHID);
		expect(first.searchParams.get('maxResults')).toBe('50');
		expect(first.searchParams.get('pageToken')).toBeNull();
		expect(second.searchParams.get('pageToken')).toBe('P2');
		expect(videos.searchParams.get('id')).toBe('aaaaaaaaaaa,bbbbbbbbbbb');
		expect(videos.searchParams.has('maxResults')).toBe(false);
	});

	it('a privát és törölt elemet a helyén hagyja, nem játszhatóként (AC-3)', async () => {
		const item = (videoId: string | undefined, position: number, title: string) => ({
			snippet: { title, position, resourceId: videoId ? { videoId } : {} },
		});
		// A privát elemnek is van videoId-ja, de a videos.list nem adja vissza.
		const { client, calls } = setup({
			playlistItems: [
				response(200, {
					items: [
						item('aaaaaaaaaaa', 0, 'In Mist She Was Standing'),
						item('ppppppppppp', 1, 'Private video'),
						item(undefined, 2, 'Deleted video'),
						item('bbbbbbbbbbb', 3, 'Under the Weeping Moon'),
					],
				}),
			],
			videos: [
				response(200, {
					items: [
						{ id: 'aaaaaaaaaaa', contentDetails: { duration: 'PT14M9S' } },
						{ id: 'bbbbbbbbbbb', contentDetails: { duration: 'PT4M13S' } },
					],
				}),
			],
		});

		const items = await client.playlistItems(ORCHID);

		expect(
			items.map(({ videoId, position, playable }) => [videoId, position, playable])
		).toEqual([
			['aaaaaaaaaaa', 0, true],
			['ppppppppppp', 1, false],
			[null, 2, false],
			['bbbbbbbbbbb', 3, true],
		]);
		expect(calls()[1].searchParams.get('id')).toBe(
			'aaaaaaaaaaa,ppppppppppp,bbbbbbbbbbb'
		);
	});
});

describe('searchVideos', () => {
	it('legfeljebb 10 videót ad hosszal és évvel, a keresés sorrendjében', async () => {
		const { client, calls } = setup({
			search: [
				response(200, {
					items: [
						{ id: { videoId: 'vvvvvvvvvv2' } },
						{ id: { videoId: 'vvvvvvvvvv1' } },
					],
				}),
			],
			videos: [
				response(200, {
					items: [
						{
							id: 'vvvvvvvvvv1',
							snippet: {
								title: 'Live',
								channelTitle: 'Opeth',
								publishedAt: '2010-04-05T10:00:00Z',
								thumbnails: thumbs('vvvvvvvvvv1'),
							},
							contentDetails: { duration: 'PT1H2M3S' },
						},
						{
							id: 'vvvvvvvvvv2',
							snippet: {
								title: 'Clip',
								channelTitle: 'OpethVEVO',
								publishedAt: '2001-01-01T00:00:00Z',
							},
							contentDetails: { duration: 'PT3M' },
						},
					],
				}),
			],
		});

		const videos = await client.searchVideos('Opeth Orchid');

		expect(videos).toEqual([
			{
				id: 'vvvvvvvvvv2',
				title: 'Clip',
				channel: 'OpethVEVO',
				thumbnailUrl: null,
				durationSec: 180,
				year: 2001,
			},
			{
				id: 'vvvvvvvvvv1',
				title: 'Live',
				channel: 'Opeth',
				thumbnailUrl: 'https://i.ytimg.com/vi/vvvvvvvvvv1/mqdefault.jpg',
				durationSec: 3723,
				year: 2010,
			},
		]);

		const [search, list] = calls();

		expect(search.searchParams.get('type')).toBe('video');
		// A lejátszó beágyazva játszik: a nem beágyazható videót nem ajánljuk fel (#138, T041).
		expect(search.searchParams.get('videoEmbeddable')).toBe('true');
		expect(search.searchParams.get('maxResults')).toBe('10');
		expect(list.searchParams.get('part')).toBe('snippet,contentDetails');
		expect(list.searchParams.has('maxResults')).toBe(false);
	});
});

describe('a hibák', () => {
	it('a kimerült kvóta okát átadja, a kulcsot nem', async () => {
		const { client } = setup({
			search: [
				response(403, {
					error: {
						message: `quota for key=${KEY}`,
						errors: [{ reason: 'quotaExceeded' }],
					},
				}),
			],
		});

		const error = await client.searchVideos('x').catch((e) => e);

		expect(error).toBeInstanceOf(YoutubeRequestError);
		expect(error.status).toBe(403);
		expect(error.reason).toBe('quotaExceeded');
		expect(String(error.message)).not.toContain(KEY);
	});

	it('olvashatatlan hibatestnél is YoutubeRequestError', async () => {
		const { client } = setup({
			search: [
				{
					status: 500,
					ok: false,
					json: async () => {
						throw new Error('nem JSON');
					},
				},
			],
		});

		const error = await client.searchPlaylists('x').catch((e) => e);

		expect(error).toBeInstanceOf(YoutubeRequestError);
		expect(error.status).toBe(500);
		expect(error.reason).toBeNull();
	});
});

describe('parseIsoDuration', () => {
	it.each([
		['PT4M13S', 253],
		['PT1H', 3600],
		['P1DT1S', 86_401],
		['PT0S', 0],
		['nonsense', null],
		[undefined, null],
	])('%s → %s', (input, seconds) => {
		expect(parseIsoDuration(input)).toBe(seconds);
	});
});
