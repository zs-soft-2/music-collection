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
	pairSongs,
	parseSpotifyAlbumRequest,
	rankAlbumCandidates,
} from './spotify-album';

const ALBUM_ID = '4LH4d3cOWNNsVw41Gqt2kv';
const CREDENTIALS = {
	clientId: 'a1b2c3d4e5f6a7b8c9d0e1f2a3b4c5d6',
	clientSecret: '0f9e8d7c6b5a49382716f5e4d3c2b1a0',
};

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
	spotifyFor: jest.Mock;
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
	const spotifyFor = jest.fn(() => ({ searchAlbums, albumTracks }));

	return {
		deps: {
			requireCaller,
			spotifyFor,
			tracks: { ofAlbum },
			writer: { write },
		},
		requireCaller,
		searchAlbums,
		albumTracks,
		spotifyFor,
		ofAlbum,
		write,
	};
}

const MATCH = {
	kind: 'match',
	credentials: CREDENTIALS,
	artist: 'Megadeth',
	name: 'Rust in Peace',
};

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
				credentials: CREDENTIALS,
				artist: '  Megadeth ',
				name: 'Rust in Peace',
				year: 1990.4,
				albumUid: 'album-1',
				spotifyAlbumId: ALBUM_ID,
			})
		).toEqual({
			kind: 'match',
			credentials: CREDENTIALS,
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
			parseSpotifyAlbumRequest({
				kind: 'match',
				credentials: CREDENTIALS,
				artist: '',
				name: 'x',
			})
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
			credentials: CREDENTIALS,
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

	it('az 500-as és a hálózati hiba unavailable, a kliens azonosítóit nem szivárogtatja', () => {
		const leaky =
			'A Spotify nem adott tokent (401): a Client ID=abc123secret hibás.';

		for (const error of [
			new SpotifyRequestError(500, leaky),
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
		credentials: CREDENTIALS,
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

describe('rankAlbumCandidates és a közelítő találat (AC-2, AC-4)', () => {
	const KEEPER = {
		name: 'Keeper of the Seven Keys, Part I',
		artist: 'Helloween',
		year: 1987,
		trackCount: null,
	};

	function helloween(
		id: string,
		name: string,
		overrides: Partial<SpotifyAlbumResult> = {}
	): SpotifyAlbumResult {
		return {
			id,
			name,
			artists: ['Helloween'],
			releaseDate: '1987-05-23',
			albumType: 'album',
			totalTracks: 8,
			...overrides,
		};
	}

	const NEAR = [
		helloween('live00000000000', 'Keeper of the Seven Keys, Part I (Live)'),
		helloween('part2000000000', 'Keeper of the Seven Keys, Part II'),
		helloween('whole00000000', 'Keeper of the Seven Keys'),
		helloween('jericho000000', 'Walls of Jericho'),
	];

	it('a 0,65 alatti és a hamis pontszámú találatot kiszűri, a többit a legjobbtól sorolja', () => {
		const ranked = rankAlbumCandidates(KEEPER, NEAR);

		expect(ranked.map((suggestion) => suggestion.id)).toEqual([
			'part2000000000',
			'whole00000000',
			'live00000000000',
		]);
		expect(ranked.every((suggestion) => suggestion.score >= 0.65)).toBe(
			true
		);
	});

	it('minden jelölthöz ad Spotify-linket és a megjelenést', () => {
		const [first] = rankAlbumCandidates(KEEPER, NEAR);

		expect(first).toEqual({
			id: 'part2000000000',
			name: 'Keeper of the Seven Keys, Part II',
			artists: ['Helloween'],
			releaseDate: '1987-05-23',
			url: 'https://open.spotify.com/album/part2000000000',
			score: expect.any(Number),
		});
	});

	it('legfeljebb ötöt ad vissza', () => {
		const many = Array.from({ length: 8 }, (_, index) =>
			helloween(
				`part2${index}0000000000`,
				'Keeper of the Seven Keys, Part II'
			)
		);

		expect(rankAlbumCandidates(KEEPER, many)).toHaveLength(5);
	});

	it('a match közelítő találatnál unsure, és sosem állít be azonosítót (AC-2)', async () => {
		const { deps } = fakes({ albums: NEAR });

		const response = (await handleSpotifyAlbum(
			{
				kind: 'match',
				credentials: CREDENTIALS,
				artist: 'Helloween',
				name: KEEPER.name,
				year: 1987,
			},
			deps
		)) as SpotifyMatchResponse;

		expect(response.status).toBe('unsure');
		expect(response.spotifyAlbumId).toBeNull();
		expect(response.candidates.map((suggestion) => suggestion.id)).toEqual([
			'part2000000000',
			'whole00000000',
			'live00000000000',
		]);
		expect(response.songs).toBeNull();
	});

	it('az egyértelmű találatnál nincs jelöltlista (AC-2)', async () => {
		const { deps } = fakes({
			albums: [helloween('exact0000000000', KEEPER.name), ...NEAR],
		});

		const response = (await handleSpotifyAlbum(
			{
				kind: 'match',
				credentials: CREDENTIALS,
				artist: 'Helloween',
				name: KEEPER.name,
				year: 1987,
			},
			deps
		)) as SpotifyMatchResponse;

		expect(response.status).toBe('matched');
		expect(response.spotifyAlbumId).toBe('exact0000000000');
		expect(response.candidates).toEqual([]);
	});

	it('a kérésben hozott spotifyAlbumId kihagyja a keresést', async () => {
		const { deps, searchAlbums } = fakes({ albums: NEAR });

		const response = (await handleSpotifyAlbum(
			{ ...MATCH, spotifyAlbumId: ALBUM_ID },
			deps
		)) as SpotifyMatchResponse;

		expect(searchAlbums).not.toHaveBeenCalled();
		expect(response).toMatchObject({
			status: 'matched',
			spotifyAlbumId: ALBUM_ID,
			candidates: [],
		});
	});
});

describe('számok párosítása és az apply (AC-5)', () => {
	const T1 = '1111111111111111111111';
	const T2 = '2222222222222222222222';
	const S1 = 'sp1aaaaaaaaaaaaaaaaaaa';
	const S2 = 'sp2bbbbbbbbbbbbbbbbbbb';
	const OTHER = 'sp9zzzzzzzzzzzzzzzzzzz';

	function own(
		overrides: Partial<TrackRecord> & { uid: string }
	): TrackRecord {
		return {
			albumUid: 'album-1',
			releaseUid: null,
			index: 1,
			name: 'Holy Wars',
			durationSec: null,
			spotifyTrackId: null,
			...overrides,
		};
	}

	function spotifyTrack(
		id: string,
		name: string,
		trackNumber: number
	): SpotifyTrackResult {
		return { id, name, discNumber: 1, trackNumber, durationMs: null };
	}

	const OWN_TRACKS = [
		own({ uid: T2, index: 2, name: 'Hangar 18' }),
		own({ uid: T1, index: 1, name: 'Holy Wars' }),
		own({ uid: 'bonus', index: 3, name: 'Bonus', releaseUid: 'rel-1' }),
	];
	const SPOTIFY = [
		spotifyTrack(S1, 'Holy Wars - 2004 Remaster', 1),
		spotifyTrack(S2, 'Hangar 18', 2),
	];

	describe('pairSongs', () => {
		it('számonként egy sort ad, index szerint, a kiadáshoz kötöttet kihagyva', () => {
			const pairs = pairSongs(OWN_TRACKS, SPOTIFY);

			expect(pairs.map((pair) => pair.trackUid)).toEqual([T1, T2]);
			expect(pairs[0]).toEqual({
				trackUid: T1,
				index: 1,
				name: 'Holy Wars',
				existingId: null,
				spotifyTrack: {
					id: S1,
					name: 'Holy Wars - 2004 Remaster',
				},
				selectable: true,
			});
		});

		it('a már azonosítóval bíró szám nem választható, és megőrzi az azonosítóját', () => {
			const [first] = pairSongs(
				[own({ uid: T1, spotifyTrackId: OTHER })],
				SPOTIFY
			);

			expect(first.existingId).toBe(OTHER);
			expect(first.selectable).toBe(false);
		});

		it('a pár nélküli szám nem választható', () => {
			const [first] = pairSongs(
				[own({ uid: T1, name: 'Teljesen más cím' })],
				[spotifyTrack(S1, 'Hangar 18', 1), spotifyTrack(S2, 'X', 2)]
			);

			expect(first.spotifyTrack).toBeNull();
			expect(first.selectable).toBe(false);
		});
	});

	describe('match, songs', () => {
		it('album-uid-vel és album-azonosítóval visszaadja a párokat, és nem ír', async () => {
			const { deps, write } = fakes({
				albums: [result()],
				tracks: OWN_TRACKS,
				spotifyTracks: SPOTIFY,
			});

			const response = (await handleSpotifyAlbum(
				{ ...MATCH, albumUid: 'album-1' },
				deps
			)) as SpotifyMatchResponse;

			expect(response.songs?.map((song) => song.trackUid)).toEqual([
				T1,
				T2,
			]);
			expect(write).not.toHaveBeenCalled();
		});

		it('album-azonosító nélkül (none) a songs null', async () => {
			const { deps } = fakes({ albums: [], tracks: OWN_TRACKS });

			const response = (await handleSpotifyAlbum(
				{ ...MATCH, albumUid: 'album-1' },
				deps
			)) as SpotifyMatchResponse;

			expect(response.songs).toBeNull();
		});

		it('a kérésben hozott spotifyAlbumId-hez is párosít', async () => {
			const { deps, albumTracks } = fakes({
				tracks: OWN_TRACKS,
				spotifyTracks: SPOTIFY,
			});

			const response = (await handleSpotifyAlbum(
				{ ...MATCH, albumUid: 'album-1', spotifyAlbumId: ALBUM_ID },
				deps
			)) as SpotifyMatchResponse;

			expect(albumTracks).toHaveBeenCalledWith(ALBUM_ID);
			expect(response.songs).toHaveLength(2);
		});
	});

	describe('apply', () => {
		const APPLY = {
			kind: 'apply',
			credentials: CREDENTIALS,
			albumUid: 'album-1',
			spotifyAlbumId: ALBUM_ID,
		};

		function applyDeps(tracks: TrackRecord[] = OWN_TRACKS) {
			return fakes({ tracks, spotifyTracks: SPOTIFY });
		}

		it('a jó párokat egyetlen írásban menti', async () => {
			const { deps, write } = applyDeps();
			write.mockResolvedValue(2);

			const response = await handleSpotifyAlbum(
				{
					...APPLY,
					pairs: [
						{ trackUid: T1, spotifyTrackId: S1 },
						{ trackUid: T2, spotifyTrackId: S2 },
					],
				},
				deps
			);

			expect(write).toHaveBeenCalledTimes(1);
			expect(write).toHaveBeenCalledWith([
				{ trackUid: T1, spotifyTrackId: S1 },
				{ trackUid: T2, spotifyTrackId: S2 },
			]);
			expect(response).toEqual({ written: 2, skipped: 0 });
		});

		it.each([
			['másik album száma', { trackUid: 'idegen', spotifyTrackId: S1 }],
			[
				'kiadáshoz kötött szám',
				{ trackUid: 'bonus', spotifyTrackId: S1 },
			],
			['nem létező szám', { trackUid: 'nincs', spotifyTrackId: S1 }],
			[
				'a Spotify számlistájában nincs ilyen azonosító',
				{ trackUid: T1, spotifyTrackId: OTHER },
			],
		])('kihagyja: %s', async (_name, pair) => {
			const { deps, write } = applyDeps([
				...OWN_TRACKS,
				own({ uid: 'idegen', albumUid: 'album-2' }),
			]);
			write.mockResolvedValue(1);

			const response = await handleSpotifyAlbum(
				{
					...APPLY,
					pairs: [pair, { trackUid: T2, spotifyTrackId: S2 }],
				},
				deps
			);

			expect(write).toHaveBeenCalledWith([
				{ trackUid: T2, spotifyTrackId: S2 },
			]);
			expect(response).toEqual({ written: 1, skipped: 1 });
		});

		it('a meglévő azonosítót nem írja felül', async () => {
			const { deps, write } = applyDeps([
				own({ uid: T1, spotifyTrackId: OTHER }),
			]);

			const response = await handleSpotifyAlbum(
				{ ...APPLY, pairs: [{ trackUid: T1, spotifyTrackId: S1 }] },
				deps
			);

			expect(write).not.toHaveBeenCalled();
			expect(response).toEqual({ written: 0, skipped: 1 });
		});

		it('ha nincs elfogadott pár, nem ír', async () => {
			const { deps, write } = applyDeps();

			const response = await handleSpotifyAlbum(
				{
					...APPLY,
					pairs: [{ trackUid: 'nincs', spotifyTrackId: S1 }],
				},
				deps
			);

			expect(write).not.toHaveBeenCalled();
			expect(response).toEqual({ written: 0, skipped: 1 });
		});

		it('számok nélküli albumra not-found', async () => {
			const { deps } = applyDeps([]);

			await expect(
				handleSpotifyAlbum(
					{ ...APPLY, pairs: [{ trackUid: T1, spotifyTrackId: S1 }] },
					deps
				)
			).rejects.toBeInstanceOf(SpotifyAlbumNotFound);
		});
	});
});

describe('a felhasználó saját Spotify-kulcsai (AC-8)', () => {
	it('a Spotify klienst a kérésben hozott kulcsokkal hozza létre', async () => {
		const { deps, spotifyFor } = fakes({ albums: [result()] });

		await handleSpotifyAlbum(MATCH, deps);

		expect(spotifyFor).toHaveBeenCalledWith(CREDENTIALS);
	});

	it.each([
		['hiányzik', undefined],
		['üres', { clientId: '', clientSecret: '' }],
		['rövid', { clientId: 'abc', clientSecret: 'def' }],
		[
			'idegen karakterekkel',
			{ clientId: CREDENTIALS.clientId, clientSecret: 'x/../'.repeat(8) },
		],
		['a secret hiányzik', { clientId: CREDENTIALS.clientId }],
	])(
		'érvénytelen a kérés, ha a kulcs %s, és a Spotifyhoz nem nyúl',
		async (_name, credentials) => {
			const { deps, spotifyFor } = fakes();

			await expect(
				handleSpotifyAlbum({ ...MATCH, credentials }, deps)
			).rejects.toBeInstanceOf(InvalidSpotifyRequest);
			expect(spotifyFor).not.toHaveBeenCalled();
		}
	);

	it('a kulcsot a jogosultság után olvassa: jogosulatlannak nem derül ki semmi', async () => {
		const { deps, requireCaller, spotifyFor } = fakes();

		requireCaller.mockRejectedValue(new Error('denied'));

		await expect(
			handleSpotifyAlbum({ ...MATCH, credentials: undefined }, deps)
		).rejects.toThrow('denied');
		expect(spotifyFor).not.toHaveBeenCalled();
	});

	it.each([400, 401])(
		'a Spotify %s-es elutasítása failed-precondition, a kulcsot nem szivárogtatja',
		(status) => {
			const mapped = mapSpotifyError(
				new SpotifyRequestError(
					status,
					`rossz ${CREDENTIALS.clientSecret}`
				)
			);

			expect(mapped.code).toBe('failed-precondition');
			expect(mapped.message).not.toContain(CREDENTIALS.clientSecret);
			expect(mapped.message).not.toContain(CREDENTIALS.clientId);
		}
	);
});
