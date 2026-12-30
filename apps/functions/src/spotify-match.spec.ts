import {
	AlbumToMatch,
	BackfillAlbum,
	CONFIDENT_SCORE,
	SpotifyAlbumCandidate,
	SpotifyCatalog,
	SpotifyTrack,
	SpotifyWrite,
	TrackToMatch,
	UNSURE_SCORE,
	albumInScope,
	albumYear,
	backfillSpotifyIds,
	matchAlbum,
	matchTracks,
	normalizeTitle,
	normalizeTrackName,
	scoreAlbumCandidate,
	similarity,
	stripEdition,
} from './spotify-match';

function album(overrides: Partial<AlbumToMatch> = {}): AlbumToMatch {
	return {
		name: 'Rust in Peace',
		artist: 'Megadeth',
		year: 1990,
		trackCount: 9,
		...overrides,
	};
}

function candidate(
	overrides: Partial<SpotifyAlbumCandidate> = {}
): SpotifyAlbumCandidate {
	return {
		id: 'original',
		name: 'Rust in Peace',
		artists: ['Megadeth'],
		releaseDate: '1990-09-24',
		albumType: 'album',
		totalTracks: 9,
		...overrides,
	};
}

function track(
	index: number,
	name: string,
	overrides: Partial<TrackToMatch> = {}
): TrackToMatch {
	return {
		uid: `t${index}`,
		name,
		index,
		durationSec: null,
		spotifyTrackId: null,
		...overrides,
	};
}

function spotifyTrack(
	trackNumber: number,
	name: string,
	overrides: Partial<SpotifyTrack> = {}
): SpotifyTrack {
	return {
		id: `s${overrides.discNumber ?? 1}-${trackNumber}`,
		name,
		discNumber: 1,
		trackNumber,
		durationMs: null,
		...overrides,
	};
}

describe('a cím normalizálása', () => {
	it('az ékezet, az írásjel és a kis-nagybetű nem számít (AC-2)', () => {
		expect(normalizeTitle('Mötley Crüe')).toBe('motley crue');
		expect(normalizeTitle("Hobbs' Angel Of Death")).toBe(
			'hobbs angel of death'
		);
		expect(normalizeTitle('…And Justice for All')).toBe(
			'and justice for all'
		);
		expect(
			normalizeTitle('Killing Is My Business... And Business Is Good!')
		).toBe(normalizeTitle('Killing is my business… and business is good'));
	});

	it('a "The" névelő és az "&" írásmódja nem számít (AC-2)', () => {
		expect(normalizeTitle('The Black Dahlia Murder')).toBe(
			normalizeTitle('Black Dahlia Murder')
		);
		expect(normalizeTitle('Flotsam & Jetsam')).toBe(
			normalizeTitle('Flotsam and Jetsam')
		);
	});

	it('üres értékre üres szöveget ad', () => {
		expect(normalizeTitle(null)).toBe('');
		expect(normalizeTitle(undefined)).toBe('');
	});
});

describe('a kiadás-toldalék levétele', () => {
	it('leveszi a zárójeles és a kötőjeles kiadás-jelölést', () => {
		expect(stripEdition('Rust in Peace (2004 Remaster)')).toBe(
			'Rust in Peace'
		);
		expect(
			stripEdition('Peace Sells… But Who’s Buying? [Deluxe Edition]')
		).toBe('Peace Sells… But Who’s Buying?');
		expect(stripEdition('Among the Living - Deluxe Edition')).toBe(
			'Among the Living'
		);
	});

	it('meghagyja a zárójelet, ami a cím része', () => {
		expect(stripEdition('For Those About to Rock (We Salute You)')).toBe(
			'For Those About to Rock (We Salute You)'
		);
	});

	it('meghagyja a kiadásra utaló szót, ha az maga a cím', () => {
		expect(stripEdition('Live After Death')).toBe('Live After Death');
	});
});

describe('a hasonlóság', () => {
	it('azonos szövegre 1, közös szó nélkül 0', () => {
		expect(similarity('rust in peace', 'rust in peace')).toBe(1);
		expect(similarity('rust in peace', 'countdown to extinction')).toBe(0);
		expect(similarity('', '')).toBe(0);
	});

	it('a közös szavak arányát adja', () => {
		expect(similarity('volume 1', 'volume 2')).toBe(0.5);
	});
});

describe('az album éve', () => {
	it('az ezredmásodpercben tárolt dátumból évet ad', () => {
		expect(albumYear(Date.UTC(1990, 8, 24))).toBe(1990);
		expect(albumYear(Date.UTC(1969, 5, 1))).toBe(1969);
	});

	it('a Date és a Timestamp értéket is érti', () => {
		const date = new Date(Date.UTC(1986, 2, 3));

		expect(albumYear(date)).toBe(1986);
		expect(albumYear({ toDate: () => date })).toBe(1986);
	});

	it('a magában álló évszámot évszámnak veszi', () => {
		expect(albumYear(1987)).toBe(1987);
		expect(albumYear('1987')).toBe(1987);
	});

	it('hiányzó vagy értelmezhetetlen értékre nem talál ki évet', () => {
		expect(albumYear(null)).toBeNull();
		expect(albumYear(undefined)).toBeNull();
		expect(albumYear('')).toBeNull();
		expect(albumYear('ismeretlen')).toBeNull();
	});
});

describe('az album-jelölt pontozása', () => {
	it('a mindenben egyező jelölt 1 pontot kap', () => {
		expect(scoreAlbumCandidate(album(), candidate())).toBe(1);
	});

	it('más előadó albuma 0 pont, akármennyire egyezik a cím', () => {
		expect(
			scoreAlbumCandidate(
				album(),
				candidate({ artists: ['Megadeath Tribute'] })
			)
		).toBe(0);
	});

	it('a "Death" nem egyezik a "Deathrow"-val', () => {
		expect(
			scoreAlbumCandidate(
				album({ name: 'Leprosy', artist: 'Death' }),
				candidate({ name: 'Leprosy', artists: ['Deathrow'] })
			)
		).toBe(0);
	});

	it('a közreműködővel bővített előadónév részben egyezik', () => {
		const score = scoreAlbumCandidate(
			album({ name: 'Apocalyptic Love', artist: 'Slash', year: 2012 }),
			candidate({
				name: 'Apocalyptic Love',
				artists: ['Slash feat. Myles Kennedy and The Conspirators'],
				releaseDate: '2012-05-22',
			})
		);

		expect(score).toBeGreaterThanOrEqual(UNSURE_SCORE);
		expect(score).toBeLessThan(1);
	});

	it('egészen más cím 0 pont', () => {
		expect(
			scoreAlbumCandidate(
				album(),
				candidate({ name: 'Countdown to Extinction' })
			)
		).toBe(0);
	});

	it('az újrakiadás éve miatt nem esik a biztos határ alá', () => {
		expect(
			scoreAlbumCandidate(
				album(),
				candidate({ releaseDate: '2004-07-27' })
			)
		).toBeGreaterThanOrEqual(CONFIDENT_SCORE);
	});

	it('ismeretlen év és számlista mellett is biztos a pontos egyezés', () => {
		expect(
			scoreAlbumCandidate(
				album({ year: null, trackCount: null }),
				candidate()
			)
		).toBeGreaterThanOrEqual(CONFIDENT_SCORE);
	});
});

describe('az album párosítása', () => {
	it('az eredetit választja a deluxe, a remaster és a koncert elé (AC-1)', () => {
		const match = matchAlbum(album(), [
			candidate({
				id: 'live',
				name: 'Rust in Peace (Live)',
				releaseDate: '2010-09-07',
				totalTracks: 16,
			}),
			candidate({
				id: 'deluxe',
				name: 'Rust in Peace (Deluxe Edition)',
				totalTracks: 13,
			}),
			candidate({
				id: 'remaster',
				name: 'Rust in Peace (2004 Remaster)',
			}),
			candidate(),
		]);

		expect(match.status).toBe('matched');
		expect(match.candidate?.id).toBe('original');
	});

	it('eredeti híján a remastert választja a koncert elé (AC-1)', () => {
		const match = matchAlbum(album(), [
			candidate({ id: 'live', name: 'Rust in Peace (Live)' }),
			candidate({
				id: 'remaster',
				name: 'Rust in Peace (2004 Remaster)',
			}),
		]);

		expect(match.status).toBe('matched');
		expect(match.candidate?.id).toBe('remaster');
	});

	it('az újrakevert, bővített kiadást elfogadja, ha csak az van (AC-1)', () => {
		const match = matchAlbum(album(), [
			candidate({
				id: 'live',
				name: 'Rust in Peace Live',
				releaseDate: '2010',
			}),
			candidate({
				id: 'remix',
				name: 'Rust In Peace (2004 Remix / Expanded Edition)',
				totalTracks: 13,
			}),
		]);

		expect(match.status).toBe('matched');
		expect(match.candidate?.id).toBe('remix');
	});

	it('a remixalbumot nem tartja az eredetinek', () => {
		const match = matchAlbum(album(), [
			candidate({ id: 'remixes', name: 'Rust in Peace (The Remixes)' }),
		]);

		expect(match.status).not.toBe('matched');
	});

	it('a koncertlemezt nem tartja a stúdiólemeznek', () => {
		const match = matchAlbum(album(), [
			candidate({ id: 'live', name: 'Rust in Peace (Live)' }),
		]);

		expect(match.status).not.toBe('matched');
	});

	it('a koncertlemezhez a koncertlemezt párosítja', () => {
		const match = matchAlbum(
			album({
				name: 'Live After Death',
				artist: 'Iron Maiden',
				year: 1985,
				trackCount: null,
			}),
			[
				candidate({
					id: 'lad',
					name: 'Live After Death (2020 Remaster)',
					artists: ['Iron Maiden'],
					releaseDate: '1985-10-14',
				}),
			]
		);

		expect(match.status).toBe('matched');
		expect(match.candidate?.id).toBe('lad');
	});

	it('az írásmód eltérése mellett is megtalálja (AC-2)', () => {
		const match = matchAlbum(
			album({
				name: 'Killing Is My Business... And Business Is Good!',
				year: 1985,
				trackCount: null,
			}),
			[
				candidate({
					id: 'kimb',
					name: 'Killing is my business… and business is good',
					artists: ['MEGADETH'],
					releaseDate: '1985',
				}),
			]
		);

		expect(match.status).toBe('matched');
		expect(match.candidate?.id).toBe('kimb');
	});

	it('jelölt nélkül nincs találat (AC-3)', () => {
		expect(matchAlbum(album(), [])).toEqual({
			status: 'none',
			candidate: null,
			score: 0,
		});
	});

	it('küszöb alatti jelöltnél nincs találat (AC-3)', () => {
		const match = matchAlbum(album(), [
			candidate({ name: 'Countdown to Extinction' }),
			candidate({ artists: ['Valaki Más'] }),
		]);

		expect(match.status).toBe('none');
		expect(match.candidate).toBeNull();
	});

	it('a majdnem egyező címet bizonytalannak jelöli, nem írja be (AC-3)', () => {
		const match = matchAlbum(
			album({
				name: 'Keeper of the Seven Keys, Part I',
				artist: 'Helloween',
				year: 1987,
				trackCount: null,
			}),
			[
				candidate({
					id: 'part-2',
					name: 'Keeper of the Seven Keys, Part II',
					artists: ['Helloween'],
					releaseDate: '1988',
				}),
			]
		);

		expect(match.status).toBe('unsure');
		expect(match.candidate?.id).toBe('part-2');
	});

	it('azonos pontszámnál a korábbi megjelenést választja', () => {
		const match = matchAlbum(album({ year: null, trackCount: null }), [
			candidate({ id: 'later', releaseDate: '2011-01-01' }),
			candidate({ id: 'earlier', releaseDate: '1990-09-24' }),
		]);

		expect(match.candidate?.id).toBe('earlier');
	});
});

describe('a számnév normalizálása', () => {
	it('leveszi a remaster-jelölést, de a koncertet nem', () => {
		expect(
			normalizeTrackName('Holy Wars...The Punishment Due - 2004 Remaster')
		).toBe('holy wars the punishment due');
		expect(normalizeTrackName('Hangar 18 (Remastered 2004)')).toBe(
			'hangar 18'
		);
		expect(normalizeTrackName('Hangar 18 (Live)')).toBe('hangar 18 live');
	});

	it('az évszámos újrakeverést leveszi, a külön remixet nem', () => {
		expect(normalizeTrackName('Hangar 18 - 2004 Remix')).toBe('hangar 18');
		expect(normalizeTrackName('Hangar 18 (Club Remix)')).toBe(
			'hangar 18 club remix'
		);
	});
});

describe('a számok párosítása', () => {
	it('név szerint párosít, a sorrendtől függetlenül', () => {
		expect(
			matchTracks(
				[
					track(1, 'Holy Wars... The Punishment Due'),
					track(2, 'Hangar 18'),
				],
				[
					spotifyTrack(1, 'Hangar 18 - 2004 Remaster'),
					spotifyTrack(
						2,
						'Holy Wars...The Punishment Due - 2004 Remaster'
					),
				]
			)
		).toEqual({ t1: 's1-2', t2: 's1-1' });
	});

	it('a Spotify ráadásszámai pár nélkül maradnak (AC-4)', () => {
		const matches = matchTracks(
			[track(1, 'Holy Wars'), track(2, 'Hangar 18')],
			[
				spotifyTrack(1, 'Holy Wars'),
				spotifyTrack(2, 'Hangar 18'),
				spotifyTrack(3, 'My Creation'),
				spotifyTrack(4, 'Holy Wars (Demo)'),
			]
		);

		expect(matches).toEqual({ t1: 's1-1', t2: 's1-2' });
	});

	it('több lemezes kiadásnál a lemezek sorrendjében számol (AC-4)', () => {
		const matches = matchTracks(
			[
				track(1, 'Intro'),
				track(2, 'Aces High'),
				track(3, 'Intro'),
				track(4, 'Wrathchild'),
			],
			[
				spotifyTrack(1, 'Intro', { discNumber: 2 }),
				spotifyTrack(2, 'Wrathchild', { discNumber: 2 }),
				spotifyTrack(1, 'Intro'),
				spotifyTrack(2, 'Aces High'),
			]
		);

		expect(matches).toEqual({
			t1: 's1-1',
			t2: 's1-2',
			t3: 's2-1',
			t4: 's2-2',
		});
	});

	it('a név szerint nem talált számot azonos hosszú listánál a hossz alapján párosítja', () => {
		const matches = matchTracks(
			[track(1, 'Hangar 18'), track(2, 'Öt mágus', { durationSec: 342 })],
			[
				spotifyTrack(1, 'Hangar 18'),
				spotifyTrack(2, 'Five Magics', { durationMs: 345_000 }),
			]
		);

		expect(matches).toEqual({ t1: 's1-1', t2: 's1-2' });
	});

	it('a párosítatlan szám azonosító nélkül marad (AC-4)', () => {
		const sameCount = matchTracks(
			[track(1, 'Hangar 18'), track(2, 'Öt mágus', { durationSec: 200 })],
			[
				spotifyTrack(1, 'Hangar 18'),
				spotifyTrack(2, 'Five Magics', { durationMs: 345_000 }),
			]
		);
		const otherCount = matchTracks(
			[track(1, 'Hangar 18'), track(2, 'Öt mágus')],
			[
				spotifyTrack(1, 'Hangar 18'),
				spotifyTrack(2, 'Five Magics'),
				spotifyTrack(3, 'Poison Was the Cure'),
			]
		);

		expect(sameCount).toEqual({ t1: 's1-1' });
		expect(otherCount).toEqual({ t1: 's1-1' });
	});

	it('a már beállított számhoz nem nyúl, és az azonosítóját nem adja ki másnak', () => {
		const matches = matchTracks(
			[track(1, 'Intro', { spotifyTrackId: 's1-2' }), track(2, 'Intro')],
			[spotifyTrack(1, 'Intro'), spotifyTrack(2, 'Intro')]
		);

		expect(matches).toEqual({ t2: 's1-1' });
	});

	describe('sorrend nélkül (#146)', () => {
		const tracks = [
			track(1, 'Hangar 18'),
			track(2, 'Five Magic', { durationSec: 345 }),
		];
		const spotifyTracks = [
			spotifyTrack(1, 'Hangar 18'),
			spotifyTrack(2, 'Five Magics', { durationMs: 345_000 }),
		];

		it('alapból a sorrend is párosít, ha a két lista egyforma hosszú', () => {
			expect(matchTracks(tracks, spotifyTracks)).toEqual({
				t1: 's1-1',
				t2: 's1-2',
			});
		});

		it('positional: false mellett csak a cím párosít, egyforma hossznál is', () => {
			expect(
				matchTracks(tracks, spotifyTracks, { positional: false })
			).toEqual({ t1: 's1-1' });
		});

		it('positional: false mellett az azonos címeket a legközelebbi sorszám dönti el', () => {
			expect(
				matchTracks(
					[track(1, 'Intro'), track(3, 'Intro')],
					[
						spotifyTrack(1, 'Intro'),
						spotifyTrack(2, 'Outro'),
						spotifyTrack(3, 'Intro'),
					],
					{ positional: false }
				)
			).toEqual({ t1: 's1-1', t3: 's1-3' });
		});
	});
});

describe('a visszatöltés', () => {
	const TRACKS = [
		spotifyTrack(1, 'Holy Wars... The Punishment Due'),
		spotifyTrack(2, 'Hangar 18'),
	];

	function backfillAlbum(
		overrides: Partial<BackfillAlbum> = {}
	): BackfillAlbum {
		return {
			path: 'artist/megadeth/album/rip',
			name: 'Rust in Peace',
			artist: 'Megadeth',
			year: 1990,
			spotifyAlbumId: null,
			tracks: [
				{
					...track(1, 'Holy Wars... The Punishment Due'),
					path: 'track/t1',
				},
				{ ...track(2, 'Hangar 18'), path: 'track/t2' },
			],
			...overrides,
		};
	}

	function catalog(
		overrides: Partial<jest.Mocked<SpotifyCatalog>> = {}
	): jest.Mocked<SpotifyCatalog> {
		return {
			searchAlbums: jest
				.fn()
				.mockResolvedValue([candidate({ totalTracks: 2 })]),
			albumTracks: jest.fn().mockResolvedValue(TRACKS),
			...overrides,
		};
	}

	const EXPECTED_WRITES: SpotifyWrite[] = [
		{
			path: 'artist/megadeth/album/rip',
			data: { spotifyAlbumId: 'original' },
		},
		{ path: 'track/t1', data: { spotifyTrackId: 's1-1' } },
		{ path: 'track/t2', data: { spotifyTrackId: 's1-2' } },
	];

	it('megerősítés nélkül semmit nem ír, csak a tervet adja vissza (AC-5)', async () => {
		const commit = jest.fn();
		const report = await backfillSpotifyIds({
			albums: [backfillAlbum()],
			spotify: catalog(),
			confirm: false,
			commit,
		});

		expect(commit).not.toHaveBeenCalled();
		expect(report.committed).toBe(false);
		expect(report.writes).toEqual(EXPECTED_WRITES);
	});

	it('megerősítéssel egyszer ír, az egész tervet', async () => {
		const commit = jest.fn().mockResolvedValue(undefined);
		const report = await backfillSpotifyIds({
			albums: [backfillAlbum()],
			spotify: catalog(),
			confirm: true,
			commit,
		});

		expect(commit).toHaveBeenCalledTimes(1);
		expect(commit).toHaveBeenCalledWith(EXPECTED_WRITES);
		expect(report.committed).toBe(true);
		expect(report.matched).toEqual([
			{
				path: 'artist/megadeth/album/rip',
				spotifyAlbumId: 'original',
				score: 1,
			},
		]);
	});

	it('a kitöltött albumazonosítót megerősítéssel sem írja felül (AC-5)', async () => {
		const spotify = catalog();
		const commit = jest.fn().mockResolvedValue(undefined);
		const report = await backfillSpotifyIds({
			albums: [backfillAlbum({ spotifyAlbumId: 'kezzel-beirt' })],
			spotify,
			confirm: true,
			commit,
		});

		expect(spotify.searchAlbums).not.toHaveBeenCalled();
		expect(spotify.albumTracks).toHaveBeenCalledWith('kezzel-beirt');
		expect(report.writes).toEqual(EXPECTED_WRITES.slice(1));
	});

	it('a kitöltött számazonosítót megerősítéssel sem írja felül (AC-5)', async () => {
		const base = backfillAlbum();
		const report = await backfillSpotifyIds({
			albums: [
				{
					...base,
					tracks: [
						{ ...base.tracks[0], spotifyTrackId: 'kezzel-beirt' },
						base.tracks[1],
					],
				},
			],
			spotify: catalog(),
			confirm: true,
			commit: jest.fn().mockResolvedValue(undefined),
		});

		expect(report.writes).toEqual([EXPECTED_WRITES[0], EXPECTED_WRITES[2]]);
	});

	it('a teljesen kitöltött albumért nem kérdezi a Spotify-t', async () => {
		const base = backfillAlbum({ spotifyAlbumId: 'megvan' });
		const spotify = catalog();
		const commit = jest.fn();
		const report = await backfillSpotifyIds({
			albums: [
				{
					...base,
					tracks: base.tracks.map((item) => ({
						...item,
						spotifyTrackId: 'megvan',
					})),
				},
			],
			spotify,
			confirm: true,
			commit,
		});

		expect(spotify.searchAlbums).not.toHaveBeenCalled();
		expect(spotify.albumTracks).not.toHaveBeenCalled();
		expect(commit).not.toHaveBeenCalled();
		expect(report.writes).toEqual([]);
	});

	it('a bizonytalan találatot jelenti, de nem írja be', async () => {
		const spotify = catalog({
			searchAlbums: jest
				.fn()
				.mockResolvedValue([
					candidate({ id: 'live', name: 'Rust in Peace (Live)' }),
				]),
		});
		const report = await backfillSpotifyIds({
			albums: [backfillAlbum()],
			spotify,
			confirm: true,
			commit: jest.fn(),
		});

		expect(report.writes).toEqual([]);
		expect(report.unsure).toHaveLength(1);
		expect(report.unsure[0].candidate.id).toBe('live');
		expect(spotify.albumTracks).not.toHaveBeenCalled();
	});

	it('a találat nélküli albumot és a pár nélküli számot megszámolja', async () => {
		const report = await backfillSpotifyIds({
			albums: [
				backfillAlbum({
					path: 'artist/x/album/nincs',
					name: 'Nincs Ilyen',
				}),
				backfillAlbum(),
			],
			spotify: catalog({
				searchAlbums: jest
					.fn()
					.mockResolvedValueOnce([])
					.mockResolvedValueOnce([candidate({ totalTracks: 2 })]),
				albumTracks: jest.fn().mockResolvedValue([TRACKS[0]]),
			}),
			confirm: false,
			commit: jest.fn(),
		});

		expect(report.unmatched).toEqual([
			{
				path: 'artist/x/album/nincs',
				artist: 'Megadeth',
				name: 'Nincs Ilyen',
			},
		]);
		expect(report.unmatchedTracks).toBe(1);
	});

	it('számok nélkül csak az albumot írja', async () => {
		const spotify = catalog();
		const report = await backfillSpotifyIds({
			albums: [backfillAlbum()],
			spotify,
			confirm: false,
			commit: jest.fn(),
			withTracks: false,
		});

		expect(spotify.albumTracks).not.toHaveBeenCalled();
		expect(report.writes).toEqual([EXPECTED_WRITES[0]]);
	});

	it('Spotify-hibánál megáll, és az addigi tervet beírja', async () => {
		const commit = jest.fn().mockResolvedValue(undefined);
		const onAlbum = jest.fn();
		const report = await backfillSpotifyIds({
			albums: [
				backfillAlbum(),
				backfillAlbum({ path: 'artist/megadeth/album/masik' }),
				backfillAlbum({ path: 'artist/megadeth/album/harmadik' }),
			],
			spotify: catalog({
				searchAlbums: jest
					.fn()
					.mockResolvedValueOnce([candidate({ totalTracks: 2 })])
					.mockRejectedValueOnce(new Error('elfogyott a keret')),
			}),
			confirm: true,
			commit,
			onAlbum,
		});

		expect(report.stoppedBy).toBe('elfogyott a keret');
		expect(onAlbum).toHaveBeenCalledTimes(1);
		expect(commit).toHaveBeenCalledWith(EXPECTED_WRITES);
	});
});

describe('albumInScope', () => {
	const rip = {
		path: 'album/rip',
		name: 'Rust in Peace',
		artist: 'Megadeth',
	};

	it('hatókör nélkül minden névvel és előadóval rendelkező albumot beenged', () => {
		expect(albumInScope(rip, {})).toBe(true);
		expect(
			albumInScope(rip, { artist: null, title: '', ownedUids: null })
		).toBe(true);
	});

	it('a nevet vagy előadót nélkülöző albumot sosem engedi be', () => {
		expect(albumInScope({ ...rip, name: '' }, {})).toBe(false);
		expect(albumInScope({ ...rip, artist: '' }, {})).toBe(false);
	});

	it('a címet a normalizált alakja szerint egyezteti', () => {
		expect(albumInScope(rip, { title: 'rust in peace' })).toBe(true);
		expect(albumInScope(rip, { title: 'RUST  IN PEACE!' })).toBe(true);
		expect(albumInScope(rip, { title: 'Rust in' })).toBe(false);
		expect(albumInScope(rip, { title: 'Peace Sells' })).toBe(false);
	});

	it('az előadót a normalizált alakja szerint egyezteti', () => {
		expect(albumInScope(rip, { artist: 'MEGADETH' })).toBe(true);
		expect(albumInScope(rip, { artist: 'Metallica' })).toBe(false);
	});

	it('a cím és az előadó együtt szűr: mindkettőnek egyeznie kell', () => {
		expect(
			albumInScope(rip, { artist: 'Megadeth', title: 'Rust in Peace' })
		).toBe(true);
		expect(
			albumInScope(rip, { artist: 'Metallica', title: 'Rust in Peace' })
		).toBe(false);
		expect(
			albumInScope(rip, { artist: 'Megadeth', title: 'Peace Sells' })
		).toBe(false);
	});

	it('a gyűjtő példányai közül csak a birtokolt album uid-ját engedi be', () => {
		expect(albumInScope(rip, { ownedUids: new Set(['rip']) })).toBe(true);
		expect(albumInScope(rip, { ownedUids: new Set(['other']) })).toBe(
			false
		);
		expect(albumInScope(rip, { ownedUids: new Set() })).toBe(false);
	});
});
