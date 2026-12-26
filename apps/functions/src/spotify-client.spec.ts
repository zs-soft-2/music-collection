import {
	SpotifyFetch,
	SpotifyRequestError,
	SpotifyResponse,
	createSpotifyClient,
} from './spotify-client';

function response(
	status: number,
	body: unknown = {},
	headers: Record<string, string> = {}
): SpotifyResponse {
	return {
		status,
		ok: status >= 200 && status < 300,
		headers: { get: (name) => headers[name] ?? null },
		json: async () => body,
	};
}

const TOKEN = response(200, { access_token: 'token-1', expires_in: 3600 });
const ALBUM = {
	id: 'album-1',
	name: 'Rust in Peace',
	artists: [{ name: 'Megadeth' }],
	release_date: '1990-09-24',
	album_type: 'album',
	total_tracks: 9,
};
const FOUND = response(200, { albums: { items: [ALBUM] } });

/** A hívások sorban kapják a válaszokat; a token-kérés is egy hívás. */
function setup(responses: SpotifyResponse[]) {
	const queue = [...responses];
	const fetch = jest.fn<ReturnType<SpotifyFetch>, Parameters<SpotifyFetch>>(
		async () => {
			const next = queue.shift();

			if (!next) throw new Error('váratlan kérés');

			return next;
		}
	);
	const sleep = jest.fn().mockResolvedValue(undefined);
	const clock = { now: 1_000_000 };
	const client = createSpotifyClient({
		clientId: 'id',
		clientSecret: 'secret',
		fetch,
		sleep,
		now: () => clock.now,
	});
	const urls = () => fetch.mock.calls.map(([url]) => url);

	return { client, fetch, sleep, clock, urls };
}

describe('a hitelesítés', () => {
	it('alkalmazás-szintű tokent kér, és azzal keres', async () => {
		const { client, fetch } = setup([TOKEN, FOUND]);

		await client.searchAlbums('Megadeth', 'Rust in Peace');

		const [tokenUrl, tokenInit] = fetch.mock.calls[0];
		const [, searchInit] = fetch.mock.calls[1];

		expect(tokenUrl).toBe('https://accounts.spotify.com/api/token');
		expect(tokenInit?.method).toBe('POST');
		expect(tokenInit?.body).toBe('grant_type=client_credentials');
		expect(tokenInit?.headers?.['Authorization']).toBe(
			`Basic ${Buffer.from('id:secret').toString('base64')}`
		);
		expect(searchInit?.headers?.['Authorization']).toBe('Bearer token-1');
	});

	it('a tokent a lejáratáig újrahasználja, utána újat kér', async () => {
		const { client, clock, urls } = setup([
			TOKEN,
			FOUND,
			FOUND,
			TOKEN,
			FOUND,
		]);

		await client.searchAlbums('Megadeth', 'Rust in Peace');
		await client.searchAlbums('Megadeth', 'Rust in Peace');
		clock.now += 3600 * 1000;
		await client.searchAlbums('Megadeth', 'Rust in Peace');

		expect(
			urls().filter((url) => url.includes('accounts.spotify.com'))
		).toHaveLength(2);
	});

	it('hibás kulcsnál érthető hibát ad', async () => {
		const { client } = setup([response(400, { error: 'invalid_client' })]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).rejects.toThrow(/Client ID vagy a Client Secret hibás/);
	});

	it('a 401-es válaszra egyszer új tokent kér', async () => {
		const { client, urls } = setup([TOKEN, response(401), TOKEN, FOUND]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).resolves.toHaveLength(1);
		expect(
			urls().filter((url) => url.includes('accounts.spotify.com'))
		).toHaveLength(2);
	});
});

describe('az albumkeresés', () => {
	it('mezőre szűrve keres, legfeljebb tíz találatot kérve', async () => {
		const { client, urls } = setup([TOKEN, FOUND]);

		const albums = await client.searchAlbums(
			'Megadeth',
			'Peace Sells "But Who\'s Buying?"'
		);
		const url = new URL(urls()[1]);

		expect(url.origin + url.pathname).toBe(
			'https://api.spotify.com/v1/search'
		);
		expect(url.searchParams.get('type')).toBe('album');
		expect(url.searchParams.get('limit')).toBe('10');
		expect(url.searchParams.get('q')).toBe(
			'album:"Peace Sells  But Who\'s Buying?" artist:"Megadeth"'
		);
		expect(albums).toEqual([
			{
				id: 'album-1',
				name: 'Rust in Peace',
				artists: ['Megadeth'],
				releaseDate: '1990-09-24',
				albumType: 'album',
				totalTracks: 9,
			},
		]);
	});

	it('találat híján szabad szöveggel is megpróbálja', async () => {
		const { client, urls } = setup([
			TOKEN,
			response(200, { albums: { items: [] } }),
			FOUND,
		]);

		const albums = await client.searchAlbums('Megadeth', 'Rust in Peace');

		expect(new URL(urls()[2]).searchParams.get('q')).toBe(
			'Megadeth Rust in Peace'
		);
		expect(albums).toHaveLength(1);
	});

	it('a hiányzó mezőket és az üres találatot elviseli', async () => {
		const { client } = setup([
			TOKEN,
			response(200, {
				albums: { items: [null, { id: 'album-2', name: 'Csak Név' }] },
			}),
		]);

		expect(await client.searchAlbums('Valaki', 'Csak Név')).toEqual([
			{
				id: 'album-2',
				name: 'Csak Név',
				artists: [],
				releaseDate: null,
				albumType: null,
				totalTracks: null,
			},
		]);
	});
});

describe('az album számlistája', () => {
	it('végiglapozza az összes oldalt', async () => {
		const { client, urls } = setup([
			TOKEN,
			response(200, {
				items: [
					{
						id: 'track-1',
						name: 'Holy Wars',
						disc_number: 1,
						track_number: 1,
						duration_ms: 392_000,
					},
				],
				next: 'https://api.spotify.com/v1/albums/album-1/tracks?offset=50&limit=50',
			}),
			response(200, {
				items: [{ id: 'track-2', name: 'Hangar 18' }],
				next: null,
			}),
		]);

		const tracks = await client.albumTracks('album-1');

		expect(urls()[1]).toBe(
			'https://api.spotify.com/v1/albums/album-1/tracks?limit=50'
		);
		expect(urls()[2]).toContain('offset=50');
		expect(tracks).toEqual([
			{
				id: 'track-1',
				name: 'Holy Wars',
				discNumber: 1,
				trackNumber: 1,
				durationMs: 392_000,
			},
			{
				id: 'track-2',
				name: 'Hangar 18',
				discNumber: 1,
				trackNumber: 0,
				durationMs: null,
			},
		]);
	});
});

describe('a 429-es válasz (AC-6)', () => {
	it('a Retry-After szerint vár, és újrapróbálja', async () => {
		const { client, sleep } = setup([
			TOKEN,
			response(429, {}, { 'Retry-After': '7' }),
			FOUND,
		]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).resolves.toHaveLength(1);
		expect(sleep).toHaveBeenCalledTimes(1);
		expect(sleep).toHaveBeenCalledWith(7000);
	});

	it('Retry-After nélkül két másodpercet vár', async () => {
		const { client, sleep } = setup([TOKEN, response(429), FOUND]);

		await client.searchAlbums('Megadeth', 'Rust in Peace');

		expect(sleep).toHaveBeenCalledWith(2000);
	});

	it('ötödik próbálkozásra feladja', async () => {
		const limited = response(429, {}, { 'Retry-After': '1' });
		const { client, sleep } = setup([
			TOKEN,
			limited,
			limited,
			limited,
			limited,
			limited,
		]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).rejects.toMatchObject({ status: 429 });
		expect(sleep).toHaveBeenCalledTimes(4);
	});

	it('az elfogyott keretet nem üli ki, hanem megmondja, mikor lehet újra', async () => {
		const { client, sleep } = setup([
			TOKEN,
			response(429, {}, { 'Retry-After': '3600' }),
		]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).rejects.toThrow(/60 perc múlva/);
		expect(sleep).not.toHaveBeenCalled();
	});
});

describe('a többi hiba', () => {
	it('a szerverhibát újrapróbálja', async () => {
		const { client, sleep } = setup([TOKEN, response(503), FOUND]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).resolves.toHaveLength(1);
		expect(sleep).toHaveBeenCalledWith(1000);
	});

	it('a kliens-hibát a Spotify üzenetével dobja tovább', async () => {
		const { client, sleep } = setup([
			TOKEN,
			response(404, { error: { message: 'Non existing id' } }),
		]);

		const failure = client.albumTracks('nincs-ilyen');

		await expect(failure).rejects.toBeInstanceOf(SpotifyRequestError);
		await expect(failure).rejects.toMatchObject({
			status: 404,
			message: 'Non existing id',
		});
		expect(sleep).not.toHaveBeenCalled();
	});
});

describe('a felhasználó saját tokenje (AC-8)', () => {
	function withToken(responses: SpotifyResponse[]) {
		const queue = [...responses];
		const fetch = jest.fn<
			ReturnType<SpotifyFetch>,
			Parameters<SpotifyFetch>
		>(async () => {
			const next = queue.shift();

			if (!next) throw new Error('váratlan kérés');

			return next;
		});
		const client = createSpotifyClient({
			accessToken: 'user-token-abc',
			fetch,
			sleep: jest.fn().mockResolvedValue(undefined),
		});

		return { client, fetch };
	}

	it('token-kérés nélkül, a kapott tokennel keres', async () => {
		const { client, fetch } = withToken([FOUND]);

		await client.searchAlbums('Megadeth', 'Rust in Peace');

		expect(fetch).toHaveBeenCalledTimes(1);
		expect(fetch.mock.calls[0][0]).toContain('/search');
		expect(JSON.stringify(fetch.mock.calls[0][1])).toContain(
			'Bearer user-token-abc'
		);
	});

	it('a 401-re nem próbálkozik újra, hanem 401-gyel hibázik', async () => {
		const { client, fetch } = withToken([response(401, {})]);

		await expect(
			client.searchAlbums('Megadeth', 'Rust in Peace')
		).rejects.toMatchObject({ status: 401 });
		expect(fetch).toHaveBeenCalledTimes(1);
	});
});
