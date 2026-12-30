import {
	albumResultsOf,
	createYoutubeMusicAlbums,
	pickAlbumPlaylist,
	YoutubeMusicAlbumResult,
} from './youtube-music-album';

/** Egy albumtalálat úgy, ahogy a YouTube Music keresője adja (2026-12-30-i mérés). */
function item(title: string, subtitle: string, playlistId: string | null) {
	return {
		musicResponsiveListItemRenderer: {
			flexColumns: [
				{
					musicResponsiveListItemFlexColumnRenderer: {
						text: { runs: [{ text: title }] },
					},
				},
				{
					musicResponsiveListItemFlexColumnRenderer: {
						text: {
							runs: subtitle
								.split(' • ')
								.flatMap((part, at) =>
									at
										? [{ text: ' • ' }, { text: part }]
										: [{ text: part }]
								),
						},
					},
				},
			],
			overlay: {
				musicItemThumbnailOverlayRenderer: {
					content: {
						musicPlayButtonRenderer: {
							playNavigationEndpoint: playlistId
								? { watchPlaylistEndpoint: { playlistId } }
								: {},
						},
					},
				},
			},
			navigationEndpoint: {
				browseEndpoint: { browseId: 'MPREb_G1MtzAR4255' },
			},
		},
	};
}

const response = (...items: unknown[]) => ({
	contents: {
		tabbedSearchResultsRenderer: {
			tabs: [
				{
					tabRenderer: {
						content: {
							sectionListRenderer: {
								contents: [
									{ musicShelfRenderer: { contents: items } },
								],
							},
						},
					},
				},
			],
		},
	},
});

const ALBUM = 'OLAK5uy_mxL2p-bGYYvf8qMQGPi2kOWNP5JoTcp3I';
const SINGLE = 'OLAK5uy_lVExPLioRQk7iIESy9B3386ELzLuqxY-4';
const XENTRIX = response(
	item('Allied with the Enemy', 'Album • Xentrix • 2026', ALBUM),
	item('Allied with the Enemy', 'Single • Xentrix • 2026', SINGLE),
	item(
		'Nil by Mouth',
		'Single • Xentrix • 2026',
		'OLAK5uy_mKGULHPjcgbSQbOosGIzUYAY_MTZhKlhA'
	),
	item(
		'Kin',
		'Album • Xentrix • 1992',
		'OLAK5uy_lLvbyZiXsbQ6XcXvFiarY0udFSEip3EDo'
	)
);

describe('albumResultsOf', () => {
	it('a találatokból kiolvassa a címet, a fajtát, az előadót és a listát', () => {
		expect(albumResultsOf(XENTRIX)[0]).toEqual({
			title: 'Allied with the Enemy',
			kind: 'Album',
			artist: 'Xentrix',
			playlistId: ALBUM,
		});
		expect(albumResultsOf(XENTRIX)).toHaveLength(4);
	});

	it('ismeretlen alakra üres listát ad', () => {
		expect(albumResultsOf({ unexpected: true })).toEqual([]);
		expect(albumResultsOf(null)).toEqual([]);
	});
});

describe('pickAlbumPlaylist', () => {
	const results = albumResultsOf(XENTRIX);

	it('azonos címnél az album nyer a kislemez előtt', () => {
		expect(
			pickAlbumPlaylist(results, {
				artist: 'Xentrix',
				name: 'Allied with the Enemy',
			})
		).toBe(ALBUM);
	});

	it('más előadó albumát nem adja', () => {
		expect(
			pickAlbumPlaylist(results, { artist: 'Megadeth', name: 'Kin' })
		).toBeNull();
	});

	it('nem talált címre null', () => {
		expect(
			pickAlbumPlaylist(results, {
				artist: 'Xentrix',
				name: 'Shattered Existence',
			})
		).toBeNull();
	});

	it('kiadás-toldalék nélkül is illeszt, ha pontos cím nincs', () => {
		const remaster: YoutubeMusicAlbumResult[] = [
			{
				title: 'Countdown To Extinction (Expanded Edition - Remastered)',
				kind: 'Album',
				artist: 'Megadeth',
				playlistId: 'OLAK5uy_mPNUD1K5VQ7geFidDjrUcJ-SGxZj4FaS8',
			},
		];

		expect(
			pickAlbumPlaylist(remaster, {
				artist: 'Megadeth',
				name: 'Countdown to Extinction',
			})
		).toBe('OLAK5uy_mPNUD1K5VQ7geFidDjrUcJ-SGxZj4FaS8');
	});

	it('két egyforma erős, különböző listájú találatnál nem dönt', () => {
		const twice: YoutubeMusicAlbumResult[] = [
			{
				title: 'Kin',
				kind: 'Album',
				artist: 'Xentrix',
				playlistId: 'OLAK5uy_aaaaaaaaaaaa',
			},
			{
				title: 'Kin',
				kind: 'Album',
				artist: 'Xentrix',
				playlistId: 'OLAK5uy_bbbbbbbbbbbb',
			},
		];

		expect(
			pickAlbumPlaylist(twice, { artist: 'Xentrix', name: 'Kin' })
		).toBeNull();
	});
});

describe('createYoutubeMusicAlbums', () => {
	it('az albumszűrős keresést küldi, és a választott listát adja', async () => {
		const fetch = jest.fn().mockResolvedValue({
			ok: true,
			status: 200,
			json: async () => XENTRIX,
		});

		await expect(
			createYoutubeMusicAlbums(fetch).albumPlaylist(
				'Xentrix',
				'Allied with the Enemy'
			)
		).resolves.toBe(ALBUM);

		const [url, init] = fetch.mock.calls[0];
		const body = JSON.parse(init.body);

		expect(url).toBe(
			'https://music.youtube.com/youtubei/v1/search?prettyPrint=false'
		);
		expect(init.method).toBe('POST');
		expect(body.query).toBe('Xentrix Allied with the Enemy');
		expect(body.params).toBe('EgWKAQIYAWoKEAkQAxAEEAoQBQ%3D%3D');
		expect(body.context.client.clientName).toBe('WEB_REMIX');
	});

	it('hibás válaszra null', async () => {
		const fetch = jest.fn().mockResolvedValue({
			ok: false,
			status: 403,
			json: async () => ({}),
		});

		await expect(
			createYoutubeMusicAlbums(fetch).albumPlaylist('Xentrix', 'Kin')
		).resolves.toBeNull();
	});
});
