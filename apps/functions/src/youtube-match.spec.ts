import type { TopicVideoDetails, YoutubePlaylistItem } from './youtube-client';
import type { YoutubeTrackRecord } from './youtube-lookup';
import {
	MAX_SUGGESTIONS,
	TopicAlbum,
	TopicTrack,
	albumOfDescription,
	groupTopicAlbums,
	matchTopicAlbum,
	pairTopicSongs,
	topicTracksOf,
	pairYoutubeSongs,
	youtubeMusicMoves,
} from './youtube-match';
import { xentrixAlliedVideos } from './youtube-topic.fixture';

describe('pairYoutubeSongs (AC-3)', () => {
	const track = (
		uid: string,
		index: number,
		name: string,
		overrides: Partial<YoutubeTrackRecord> = {}
	): YoutubeTrackRecord => ({
		uid,
		albumUid: 'album-1',
		releaseUid: null,
		index,
		name,
		durationSec: null,
		youtubeMusicVideoId: null,
		...overrides,
	});
	const item = (
		videoId: string,
		position: number,
		title: string,
		overrides: Partial<YoutubePlaylistItem> = {}
	): YoutubePlaylistItem => ({
		videoId,
		position,
		title,
		durationMs: null,
		playable: true,
		...overrides,
	});

	it('a nem játszható elem a helyén marad: a pozíciós párosítás nem csúszik el, a helyére eső szám pár nélkül marad', () => {
		const names = Array.from({ length: 10 }, (_, at) => `Song ${at + 1}`);
		const tracks = names.map((name, at) =>
			track(`t${at + 1}`, at + 1, name, { durationSec: 200 + at })
		);
		const items = names.map((name, at) =>
			at === 6
				? item('ppppppppppp', at, 'Private video', { playable: false })
				: item(`v${at + 1}`.padEnd(11, 'x'), at, name, {
						durationMs: (200 + at) * 1000,
					})
		);
		// A 3. szám címe a YouTube-on kicsit más: csak pozíció és hossz alapján párosítható.
		items[2] = item(
			'v3'.padEnd(11, 'x'),
			2,
			'Totally Different (2008 Remaster)',
			{
				durationMs: 202_000,
			}
		);

		const pairs = pairYoutubeSongs(tracks, items);

		expect(pairs[2]).toMatchObject({
			trackUid: 't3',
			video: { id: 'v3'.padEnd(11, 'x') },
			selectable: true,
		});
		expect(pairs[6]).toMatchObject({
			trackUid: 't7',
			video: null,
			selectable: false,
		});
		expect(pairs.filter((pair) => pair.selectable)).toHaveLength(9);
	});

	it('azonosító nélküli elem (videoId: null) sem kap párt, és nem csúsztat', () => {
		const pairs = pairYoutubeSongs(
			[
				track('t1', 1, 'Egy'),
				track('t2', 2, 'Kettő', { durationSec: 300 }),
			],
			[
				item(null as unknown as string, 0, 'Deleted video', {
					videoId: null,
					playable: false,
				}),
				item('bbbbbbbbbbb', 1, 'Two', { durationMs: 300_000 }),
			]
		);

		expect(pairs[0]).toMatchObject({ video: null, selectable: false });
		expect(pairs[1]).toMatchObject({
			video: { id: 'bbbbbbbbbbb' },
			selectable: true,
		});
	});

	it('a saját számokat sorrendben párosítja; a meglévő azonosítójú és a pár nélküli nem választható', () => {
		const pairs = pairYoutubeSongs(
			[
				track('t2', 2, 'Forest of October'),
				track('t1', 1, 'In Mist She Was Standing'),
				track('t3', 3, 'The Twilight Is My Robe', {
					youtubeMusicVideoId: 'ccccccccccc',
				}),
				track('t4', 4, 'Nem létező szám'),
				track('bonus', 5, 'Into the Frost of Winter', {
					releaseUid: 'release-1',
				}),
			],
			[
				item('bbbbbbbbbbb', 1, 'Forest of October'),
				item('aaaaaaaaaaa', 0, 'In Mist She Was Standing'),
				item('ccccccccccc', 2, 'The Twilight Is My Robe'),
				item('fffffffffff', 4, 'Into the Frost of Winter'),
			]
		);

		expect(pairs).toEqual([
			{
				trackUid: 't1',
				index: 1,
				name: 'In Mist She Was Standing',
				existingId: null,
				video: { id: 'aaaaaaaaaaa', title: 'In Mist She Was Standing' },
				selectable: true,
			},
			{
				trackUid: 't2',
				index: 2,
				name: 'Forest of October',
				existingId: null,
				video: { id: 'bbbbbbbbbbb', title: 'Forest of October' },
				selectable: true,
			},
			{
				trackUid: 't3',
				index: 3,
				name: 'The Twilight Is My Robe',
				existingId: 'ccccccccccc',
				video: null,
				selectable: false,
			},
			{
				trackUid: 't4',
				index: 4,
				name: 'Nem létező szám',
				existingId: null,
				video: null,
				selectable: false,
			},
		]);
	});

	it('egyforma hosszú listán a sorrend és a hossz is párt ad', () => {
		const pairs = pairYoutubeSongs(
			[track('t1', 1, 'Advent', { durationSec: 300 })],
			[
				{
					videoId: 'aaaaaaaaaaa',
					position: 0,
					title: 'Advent (Live)',
					durationMs: 302_000,
					playable: true,
				},
			]
		);

		expect(pairs[0].video?.id).toBe('aaaaaaaaaaa');
	});
});

describe('a Topic-album (#146)', () => {
	const XENTRIX = {
		id: 'UCNyfN_GOddzaxl50rXt14Yw',
		title: 'Xentrix - Topic',
	};
	const ALLIED = {
		name: 'Allied with the Enemy',
		artist: 'Xentrix',
		year: 2019,
		trackCount: 10,
	};
	const details = (): TopicVideoDetails[] =>
		xentrixAlliedVideos.items.map((video) => ({
			videoId: video.id,
			title: video.snippet.title,
			description: video.snippet.description,
			channelId: video.snippet.channelId,
			channel: video.snippet.channelTitle,
			thumbnailUrl: video.snippet.thumbnails.high?.url ?? null,
			durationMs: 1000,
			embeddable: video.status.embeddable === true,
		}));
	const topicTrack = (
		videoId: string,
		title: string,
		album: string,
		artists = ['Xentrix']
	): TopicTrack => ({
		videoId,
		title,
		artists,
		album,
		durationMs: null,
		thumbnailUrl: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
	});
	const group = (
		album: string,
		count: number,
		artists = ['Xentrix']
	): TopicAlbum => ({
		channelId: XENTRIX.id,
		channel: XENTRIX.title,
		album,
		tracks: Array.from({ length: count }, (_, i) =>
			topicTrack(
				`${album.slice(0, 4)}${i}`.padEnd(11, 'x'),
				`Song ${i + 1}`,
				album,
				artists
			)
		),
	});

	describe('albumOfDescription', () => {
		it('a Topic-szám leírásából a címet, az előadókat és az album sorát adja (AC-2)', () => {
			expect(
				albumOfDescription(
					xentrixAlliedVideos.items[0].snippet.description
				)
			).toEqual({
				title: 'Allied with the Enemy',
				artists: ['Xentrix'],
				album: 'Allied with the Enemy',
			});
		});

		it('több előadót is szétszed', () => {
			expect(
				albumOfDescription(
					'Provided to YouTube by X\n\nSong · Xentrix · Guest Singer\n\nKin\n\n℗ 2017 X'
				)
			).toEqual({
				title: 'Song',
				artists: ['Xentrix', 'Guest Singer'],
				album: 'Kin',
			});
		});

		it.each([
			['egy rajongói feltöltés', 'Full album, enjoy!\n\nTracklist: ...'],
			['üres leírás', ''],
			['hiányzó album sor', 'Provided to YouTube by X\n\nSong · Xentrix'],
			[
				'album sor helyett ℗',
				'Provided to YouTube by X\n\nSong · Xentrix\n\n℗ 2019 X',
			],
		])('%s → null', (_, description) => {
			expect(albumOfDescription(description)).toBeNull();
		});
	});

	describe('topicTracksOf és groupTopicAlbums', () => {
		it('a mért válaszból albumonként csoportosít; az Allied with the Enemy 10 száma egy csoport', () => {
			const albums = groupTopicAlbums(
				XENTRIX,
				topicTracksOf(details(), XENTRIX.id)
			);
			const allied = albums.find(
				(album) => album.album === 'Allied with the Enemy'
			);

			expect(allied?.tracks.map((track) => track.title)).toEqual([
				'Allied with the Enemy',
				'On Burned Remains',
				'We Drink the Same Poison',
				'The Dark Eternal',
				'Killer Unknown',
				'No Bridges Left to Burn',
				'Where the Madness Lies',
				'Snake in Waiting',
				'Rip Saw',
				'Doomsday Hook',
			]);
			expect(albums.map((album) => album.album)).toEqual(
				expect.arrayContaining([
					'Shattered Existence',
					'Seven Words',
					'Kin',
				])
			);
		});

		it('a nem beágyazható, a más csatornás és a nem Topic-leírású videót eldobja', () => {
			const [first, second, third] = details();

			expect(
				topicTracksOf(
					[
						{ ...first, embeddable: false },
						{ ...second, channelId: 'UCotherotherotherother00' },
						{ ...third, description: 'Official video' },
					],
					XENTRIX.id
				)
			).toEqual([]);
		});
	});

	describe('matchTopicAlbum', () => {
		it('a mért válaszra egyértelmű találat: az Allied with the Enemy, csak a saját számaival (AC-2)', () => {
			const albums = groupTopicAlbums(
				XENTRIX,
				topicTracksOf(details(), XENTRIX.id)
			);

			const match = matchTopicAlbum(ALLIED, albums);

			expect(match.status).toBe('matched');
			expect(match.album?.album).toBe('Allied with the Enemy');
			expect(match.album?.tracks).toHaveLength(10);
			expect(match.candidates).toEqual([]);
		});

		it('a csatorna más albuma nem lesz találat (FR-003)', () => {
			const albums = groupTopicAlbums(
				XENTRIX,
				topicTracksOf(details(), XENTRIX.id)
			).filter((album) => album.album !== 'Allied with the Enemy');

			expect(matchTopicAlbum(ALLIED, albums)).toMatchObject({
				status: 'none',
				album: null,
				candidates: [],
			});
		});

		it('más előadó albuma nem lesz találat (FR-003)', () => {
			expect(
				matchTopicAlbum(ALLIED, [
					group('Allied with the Enemy', 10, ['Exodus']),
				]).status
			).toBe('none');
		});

		it('a sima kiadás mellett a deluxe-ot nem kínálja: a sima a találat (REQ-YT-002)', () => {
			const match = matchTopicAlbum({ ...ALLIED, trackCount: null }, [
				group('Allied with the Enemy (Deluxe Edition)', 14),
				group('Allied with the Enemy', 10),
			]);

			expect(match.status).toBe('matched');
			expect(match.album?.album).toBe('Allied with the Enemy');
		});

		it('csak deluxe kiadásnál jelöltet ad, a forrásával és az első szám linkjével', () => {
			const deluxe = group('Allied with the Enemy (Deluxe Edition)', 14);

			const match = matchTopicAlbum({ ...ALLIED, trackCount: null }, [
				deluxe,
			]);

			expect(match.status).toBe('unsure');
			expect(match.album).toBeNull();
			expect(match.candidates).toEqual([
				{
					source: {
						kind: 'topic',
						channelId: XENTRIX.id,
						album: 'Allied with the Enemy (Deluxe Edition)',
					},
					playlistId: null,
					title: 'Allied with the Enemy (Deluxe Edition)',
					channel: 'Xentrix - Topic',
					thumbnailUrl: deluxe.tracks[0].thumbnailUrl,
					itemCount: 14,
					url: `https://music.youtube.com/watch?v=${deluxe.tracks[0].videoId}`,
					score: expect.any(Number),
				},
			]);
		});

		it('az & és az and írásmódja ugyanaz a cím', () => {
			expect(
				matchTopicAlbum(
					{ ...ALLIED, name: 'Rock and Roll', trackCount: null },
					[group('Rock & Roll', 10)]
				).status
			).toBe('matched');
		});

		it(`legfeljebb ${MAX_SUGGESTIONS} jelöltet ad, a legjobbtól`, () => {
			const match = matchTopicAlbum({ ...ALLIED, trackCount: null }, [
				group('Allied with the Enemy (Live)', 3),
				...Array.from({ length: 6 }, (_, i) =>
					group(`Allied with the Enemy (Deluxe Edition ${i})`, 12)
				),
			]);

			expect(match.candidates.length).toBeLessThanOrEqual(
				MAX_SUGGESTIONS
			);
			const scores = match.candidates.map((candidate) => candidate.score);
			expect(scores).toEqual([...scores].sort((a, b) => b - a));
		});
	});

	describe('pairTopicSongs', () => {
		const own = (
			uid: string,
			index: number,
			name: string,
			youtubeMusicVideoId: string | null = null
		): YoutubeTrackRecord => ({
			uid,
			albumUid: 'album-1',
			releaseUid: null,
			index,
			name,
			durationSec: null,
			youtubeMusicVideoId,
		});

		it('a kitöltött YouTube Music-azonosítójú sor nem választható, a nyilvános videó nem számít (#145, AC-4)', () => {
			const album: TopicAlbum = {
				channelId: XENTRIX.id,
				channel: XENTRIX.title,
				album: 'Allied with the Enemy',
				tracks: [
					topicTrack(
						'1DqYtjsVoUE',
						'Allied with the Enemy',
						'Allied with the Enemy'
					),
					topicTrack(
						'm0NZG4wWo2M',
						'Bleeding Out',
						'Allied with the Enemy'
					),
				],
			};
			const filled = own('t1', 1, 'Allied with the Enemy', 'ccccccccccc');
			const publicOnly = {
				...own('t2', 2, 'Bleeding Out'),
				youtubeVideoId: 'publicvideo',
			} as YoutubeTrackRecord;

			const pairs = pairTopicSongs([filled, publicOnly], album);

			expect(pairs[0]).toEqual(
				expect.objectContaining({
					trackUid: 't1',
					existingId: 'ccccccccccc',
					selectable: false,
				})
			);
			expect(pairs[1]).toEqual(
				expect.objectContaining({
					trackUid: 't2',
					existingId: null,
					selectable: true,
				})
			);
		});

		it('csak cím szerint párosít, a Topic-számok sorrendje nem számít (AC-2)', () => {
			const album: TopicAlbum = {
				channelId: XENTRIX.id,
				channel: XENTRIX.title,
				album: 'Allied with the Enemy',
				tracks: [
					topicTrack(
						'm0NZG4wWo2M',
						'On Burned Remains',
						'Allied with the Enemy'
					),
					topicTrack(
						'1DqYtjsVoUE',
						'Allied with the Enemy',
						'Allied with the Enemy'
					),
				],
			};

			const pairs = pairTopicSongs(
				[
					own('t1', 1, 'Allied with the Enemy'),
					own('t2', 2, 'Bleeding Out'),
				],
				album
			);

			expect(pairs).toEqual([
				expect.objectContaining({
					trackUid: 't1',
					video: {
						id: '1DqYtjsVoUE',
						title: 'Allied with the Enemy',
					},
					selectable: true,
				}),
				// Egyforma hossz mellett sem kapja meg sorrend szerint a másik számot.
				expect.objectContaining({
					trackUid: 't2',
					video: null,
					selectable: false,
				}),
			]);
		});

		it('a már azonosítóval bíró szám nem választható', () => {
			const album = group('Kin', 1);

			const [pair] = pairTopicSongs(
				[own('t1', 1, album.tracks[0].title, 'zzzzzzzzzzz')],
				album
			);

			expect(pair).toMatchObject({
				existingId: 'zzzzzzzzzzz',
				selectable: false,
			});
		});
	});
});

describe('youtubeMusicMoves (#145, AC-5)', () => {
	const ALLIED = xentrixAlliedVideos.items[0];
	const album = {
		uid: 'album-1',
		name: 'Allied With The Enemy!',
		artist: 'XENTRIX',
	};
	const input = (
		uid: string,
		youtubeVideoId: string | null,
		extra: Partial<{
			albumUid: string;
			releaseUid: string | null;
			youtubeMusicVideoId: string | null;
		}> = {}
	) => ({
		uid,
		albumUid: 'album-1',
		releaseUid: null,
		youtubeVideoId,
		youtubeMusicVideoId: null,
		...extra,
	});
	const detail = (videoId: string, description: string) => ({
		videoId,
		description,
	});
	const topic = (title: string, artist: string, albumLine: string) =>
		`Provided to YouTube by Label\n\n${title} · ${artist}\n\n${albumLine}\n\n℗ 2026`;

	it('a saját album Topic-száma átkerül, kis- és nagybetűtől, írásjeltől függetlenül', () => {
		expect(
			youtubeMusicMoves(
				[input('t1', ALLIED.id)],
				[album],
				[detail(ALLIED.id, ALLIED.snippet.description)]
			)
		).toEqual([
			{
				trackUid: 't1',
				videoId: ALLIED.id,
				decision: 'move',
				reason: 'music-track',
			},
		]);
	});

	it('minden más marad, a saját okával', () => {
		const moves = youtubeMusicMoves(
			[
				input('filled', 'aaaaaaaaaaa', {
					youtubeMusicVideoId: 'bbbbbbbbbbb',
				}),
				input('gone', 'ccccccccccc'),
				input('clip', 'ddddddddddd'),
				input('single', 'eeeeeeeeeee'),
				input('cover', 'fffffffffff'),
				input('orphan', 'ggggggggggg', { albumUid: 'nincs-ilyen' }),
			],
			[album],
			[
				detail(
					'aaaaaaaaaaa',
					topic(
						'Allied with the Enemy',
						'Xentrix',
						'Allied with the Enemy'
					)
				),
				detail(
					'ddddddddddd',
					'Xentrix - Bleeding Out (Official Video)'
				),
				detail(
					'eeeeeeeeeee',
					topic('Nil by Mouth', 'Xentrix', 'Nil by Mouth')
				),
				detail(
					'fffffffffff',
					topic(
						'Allied with the Enemy',
						'Somebody Else',
						'Allied with the Enemy'
					)
				),
				detail(
					'ggggggggggg',
					topic(
						'Allied with the Enemy',
						'Xentrix',
						'Allied with the Enemy'
					)
				),
			]
		);

		expect(
			moves.map(({ trackUid, decision, reason }) => [
				trackUid,
				decision,
				reason,
			])
		).toEqual([
			['filled', 'stay', 'music-id-filled'],
			['gone', 'stay', 'video-unreadable'],
			['clip', 'stay', 'not-a-music-track'],
			['single', 'stay', 'other-album'],
			['cover', 'stay', 'other-artist'],
			['orphan', 'stay', 'album-unknown'],
		]);
	});

	it('a nyilvános videó nélküli szám nem bemenet', () => {
		expect(
			youtubeMusicMoves(
				[input('t1', null), input('t2', '  ')],
				[album],
				[]
			)
		).toEqual([]);
	});

	it('az üresre normalizálódó név nem egyezés: a nem latin betűs album és előadó marad', () => {
		const moves = youtubeMusicMoves(
			[
				input('kanji-album', 'iiiiiiiiiii', { albumUid: 'album-jp' }),
				input('kanji-artist', 'jjjjjjjjjjj', { albumUid: 'album-jp2' }),
			],
			[
				{ uid: 'album-jp', name: '人間椅子', artist: 'XENTRIX' },
				{
					uid: 'album-jp2',
					name: 'Allied With The Enemy!',
					artist: '人間椅子',
				},
			],
			[
				detail('iiiiiiiiiii', topic('曲', 'Xentrix', '黒い太陽')),
				detail(
					'jjjjjjjjjjj',
					topic(
						'Allied with the Enemy',
						'筋肉少女帯',
						'Allied with the Enemy'
					)
				),
			]
		);

		expect(moves.map(({ trackUid, reason }) => [trackUid, reason])).toEqual(
			[
				['kanji-album', 'other-album'],
				['kanji-artist', 'other-artist'],
			]
		);
	});

	it('a kiadáshoz kötött szám marad, és a videóját nem kell olvasni', () => {
		expect(
			youtubeMusicMoves(
				[
					input('release', ALLIED.id, { releaseUid: 'release-1' }),
					input('filled', ALLIED.id, {
						releaseUid: 'release-1',
						youtubeMusicVideoId: 'bbbbbbbbbbb',
					}),
				],
				[album],
				[]
			).map(({ trackUid, reason }) => [trackUid, reason])
		).toEqual([
			['release', 'release-track'],
			['filled', 'music-id-filled'],
		]);
	});

	it('a több előadós kreditben is megtalálja az album előadóját', () => {
		expect(
			youtubeMusicMoves(
				[input('t1', 'hhhhhhhhhhh')],
				[album],
				[
					detail(
						'hhhhhhhhhhh',
						topic(
							'Allied with the Enemy',
							'Guest · Xentrix',
							'Allied with the Enemy'
						)
					),
				]
			)[0].decision
		).toBe('move');
	});
});
