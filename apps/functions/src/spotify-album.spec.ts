import { SpotifyRequestError } from './spotify-client';
import type { SpotifyAlbumResult, SpotifyTrackResult } from './spotify-client';
import {
	InvalidSpotifyRequest,
	SPOTIFY_ALBUM_PERMISSION,
	SpotifyAlbumDeps,
	SpotifyAlbumNotFound,
	SpotifyMatchResponse,
	TrackRecord,
	handleSpotifyAlbum,
	limitedSleep,
	mapSpotifyError,
	parseSpotifyAlbumRequest,
} from './spotify-album';

const ALBUM_ID = '4LH4d3cOWNNsVw41Gqt2kv';

function result(
	overrides: Partial<SpotifyAlbumResult> = {}
): SpotifyAlbumResult {
	return {
		id: ALBUM_ID,
		name: 'Rust in Peace',
		artists: ['Megadeth'],
		releaseDate: '1990-09-24',
		albumType: 'album',
		totalTracks: 9,
		...overrides,
	};
}

interface Fakes {
	deps: SpotifyAlbumDeps;
	requireCaller: jest.Mock;
	searchAlbums: jest.Mock;
	albumTracks: jest.Mock;
	ofAlbum: jest.Mock;
	write: jest.Mock;
}

/** A függőségek: valódi hálózat és adatbázis nélkül, hívásnyomkövetéssel. */
function fakes(
	options: {
		albums?: SpotifyAlbumResult[];
		spotifyTracks?: SpotifyTrackResult[];
		tracks?: TrackRecord[];
	} = {}
): Fakes {
	const requireCaller = jest.fn().mockResolvedValue('admin-1');
	const searchAlbums = jest.fn().mockResolvedValue(options.albums ?? []);
	const albumTracks = jest
		.fn()
		.mockResolvedValue(options.spotifyTracks ?? []);
	const ofAlbum = jest.fn().mockResolvedValue(options.tracks ?? []);
	const write = jest.fn().mockResolvedValue(0);

	return {
		deps: {
			requireCaller,
			spotify: { searchAlbums, albumTracks },
			tracks: { ofAlbum },
			writer: { write },
		},
		requireCaller,
		searchAlbums,
		albumTracks,
		ofAlbum,
		write,
	};
}

const MATCH = { kind: 'match', artist: 'Megadeth', name: 'Rust in Peace' };

describe('handleSpotifyAlbum, match', () => {
	it('az azonos című és előadójú albumot egyértelmű találatnak veszi (AC-1, AC-2)', async () => {
		const { deps, searchAlbums } = fakes({ albums: [result()] });

		const response = (await handleSpotifyAlbum(
			MATCH,
			deps
		)) as SpotifyMatchResponse;

		expect(searchAlbums).toHaveBeenCalledWith('Megadeth', 'Rust in Peace');
		expect(response).toEqual({
			status: 'matched',
			spotifyAlbumId: ALBUM_ID,
			candidates: [],
			songs: null,
		});
	});

	it('nincs találat: none, azonosító nélkül', async () => {
		const { deps } = fakes({ albums: [] });

		const response = (await handleSpotifyAlbum(
			MATCH,
			deps
		)) as SpotifyMatchResponse;

		expect(response.status).toBe('none');
		expect(response.spotifyAlbumId).toBeNull();
		expect(response.candidates).toEqual([]);
	});

	it('az azonos című, de másik előadótól származó albumot nem tekinti találatnak (AC-2)', async () => {
		const { deps } = fakes({
			albums: [result({ artists: ['Metallica'] })],
		});

		const response = (await handleSpotifyAlbum(
			MATCH,
			deps
		)) as SpotifyMatchResponse;

		expect(response.status).toBe('none');
		expect(response.spotifyAlbumId).toBeNull();
	});

	it('számok nélkül, album-uid nélkül a songs null', async () => {
		const { deps, ofAlbum } = fakes({ albums: [result()] });

		const response = (await handleSpotifyAlbum(
			MATCH,
			deps
		)) as SpotifyMatchResponse;

		expect(response.songs).toBeNull();
		expect(ofAlbum).not.toHaveBeenCalled();
	});

	it('a jogosultságot a legelső lépésben, a Spotify hívása előtt ellenőrzi', async () => {
		const { deps, requireCaller, searchAlbums } = fakes({
			albums: [result()],
		});

		await handleSpotifyAlbum(MATCH, deps);

		expect(requireCaller).toHaveBeenCalledWith(SPOTIFY_ALBUM_PERMISSION);
		expect(SPOTIFY_ALBUM_PERMISSION).toBe('updateAlbumEntity');
		expect(requireCaller.mock.invocationCallOrder[0]).toBeLessThan(
			searchAlbums.mock.invocationCallOrder[0]
		);
	});
});

describe('parseSpotifyAlbumRequest', () => {
	it('a match kérésből tiszta, típusos kérést csinál', () => {
		expect(
			parseSpotifyAlbumRequest({
				kind: 'match',
				artist: '  Megadeth ',
				name: 'Rust in Peace',
				year: 1990.4,
				albumUid: 'album-1',
				spotifyAlbumId: ALBUM_ID,
			})
		).toEqual({
			kind: 'match',
			artist: 'Megadeth',
			name: 'Rust in Peace',
			year: 1990,
			albumUid: 'album-1',
			spotifyAlbumId: ALBUM_ID,
		});
		expect(parseSpotifyAlbumRequest(MATCH)).toMatchObject({
			year: null,
			albumUid: null,
			spotifyAlbumId: null,
		});
	});

	it('hiányzó előadónál vagy címnél, ismeretlen fajtánál és hibás azonosítónál invalid', () => {
		expect(() =>
			parseSpotifyAlbumRequest({ kind: 'match', artist: '', name: 'x' })
		).toThrow(InvalidSpotifyRequest);
		expect(() => parseSpotifyAlbumRequest({ kind: 'drop' })).toThrow(
			InvalidSpotifyRequest
		);
		expect(() => parseSpotifyAlbumRequest(null)).toThrow(
			InvalidSpotifyRequest
		);
		expect(() =>
			parseSpotifyAlbumRequest({ ...MATCH, spotifyAlbumId: '../x' })
		).toThrow(InvalidSpotifyRequest);
	});

	it('az apply üres párlistát és hiányzó azonosítókat elutasít', () => {
		const apply = {
			kind: 'apply',
			albumUid: 'album-1',
			spotifyAlbumId: ALBUM_ID,
			pairs: [
				{ trackUid: 't1', spotifyTrackId: '11dFghVXANMlKmJXsNCbNl' },
			],
		};

		expect(parseSpotifyAlbumRequest(apply)).toEqual(apply);
		expect(() => parseSpotifyAlbumRequest({ ...apply, pairs: [] })).toThrow(
			InvalidSpotifyRequest
		);
		expect(() =>
			parseSpotifyAlbumRequest({ ...apply, albumUid: '' })
		).toThrow(InvalidSpotifyRequest);
		expect(() =>
			parseSpotifyAlbumRequest({
				...apply,
				pairs: [{ trackUid: 't1', spotifyTrackId: '' }],
			})
		).toThrow(InvalidSpotifyRequest);
	});
});

describe('mapSpotifyError', () => {
	it('a 429 resource-exhausted', () => {
		expect(mapSpotifyError(new SpotifyRequestError(429)).code).toBe(
			'resource-exhausted'
		);
	});

	it('a 401, az 500 és a hálózati hiba unavailable, a kliens azonosítóit nem szivárogtatja', () => {
		const leaky =
			'A Spotify nem adott tokent (401): a Client ID=abc123secret hibás.';

		for (const error of [
			new SpotifyRequestError(401, leaky),
			new SpotifyRequestError(500),
			new TypeError('fetch failed'),
		]) {
			const mapped = mapSpotifyError(error);

			expect(mapped.code).toBe('unavailable');
			expect(mapped.message).not.toContain('abc123secret');
		}
	});

	it('a hibás kérés invalid-argument, a hiányzó szám not-found', () => {
		expect(mapSpotifyError(new InvalidSpotifyRequest('rossz')).code).toBe(
			'invalid-argument'
		);
		expect(mapSpotifyError(new SpotifyAlbumNotFound('nincs')).code).toBe(
			'not-found'
		);
	});
});

describe('limitedSleep', () => {
	it('a határ alatti szünetet kiüli', async () => {
		const sleep = jest.fn().mockResolvedValue(undefined);

		await limitedSleep(5000, sleep)(2000);

		expect(sleep).toHaveBeenCalledWith(2000);
	});

	it('a határnál hosszabb szünetnél 429-es hibával elutasít, és nem vár', async () => {
		const sleep = jest.fn().mockResolvedValue(undefined);

		await expect(limitedSleep(5000, sleep)(6000)).rejects.toMatchObject({
			status: 429,
		});
		expect(sleep).not.toHaveBeenCalled();
	});
});

describe('handleSpotifyAlbum, jogosultság (AC-6)', () => {
	const APPLY = {
		kind: 'apply',
		albumUid: 'album-1',
		spotifyAlbumId: ALBUM_ID,
		pairs: [{ trackUid: 't1', spotifyTrackId: '11dFghVXANMlKmJXsNCbNl' }],
	};

	it.each([
		['match', MATCH],
		['apply', APPLY],
	])(
		'a(z) %s fajta is az updateAlbumEntity jogosultságot kéri',
		async (_kind, body) => {
			const { deps, requireCaller } = fakes();

			// Az apply ága ebben a lépésben még hibázhat: a jogosultság-kérés a lényeg.
			await handleSpotifyAlbum(body, deps).catch(() => undefined);

			expect(requireCaller).toHaveBeenCalledWith('updateAlbumEntity');
		}
	);

	it.each([
		['match', MATCH],
		['apply', APPLY],
	])(
		'jogosultság nélkül a(z) %s fajta elutasít, és semmihez nem nyúl',
		async (_kind, body) => {
			const denied = Object.assign(new Error('Nincs jogosultság.'), {
				code: 'permission-denied',
			});
			const {
				deps,
				requireCaller,
				searchAlbums,
				albumTracks,
				ofAlbum,
				write,
			} = fakes({ albums: [result()] });

			requireCaller.mockRejectedValue(denied);

			await expect(handleSpotifyAlbum(body, deps)).rejects.toBe(denied);

			expect(searchAlbums).not.toHaveBeenCalled();
			expect(albumTracks).not.toHaveBeenCalled();
			expect(ofAlbum).not.toHaveBeenCalled();
			expect(write).not.toHaveBeenCalled();
		}
	);
});
