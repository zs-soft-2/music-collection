import type { YoutubePlaylist, YoutubePlaylistItem } from './youtube-client';
import type { YoutubeTrackRecord } from './youtube-lookup';
import {
	MAX_SUGGESTIONS,
	matchYoutubeAlbum,
	pairYoutubeSongs,
	rankYoutubeCandidates,
	toAlbumCandidate,
} from './youtube-match';

const ORCHID: YoutubePlaylist = {
	id: 'OLAK5uy_kOrchidOrchidOrchidOrchidOrch',
	title: 'Album - Orchid',
	channel: 'Opeth - Topic',
	thumbnailUrl: 'https://i.ytimg.com/x.jpg',
	itemCount: 7,
};
const ALBUM = { name: 'Orchid', artist: 'Opeth', year: 1995, trackCount: null };

const playlist = (overrides: Partial<YoutubePlaylist>): YoutubePlaylist => ({
	...ORCHID,
	...overrides,
});

describe('toAlbumCandidate', () => {
	it('leveszi az „Album - ” előtagot és a „ - Topic” véget, az évet nem tippeli', () => {
		expect(toAlbumCandidate(ORCHID)).toEqual({
			id: ORCHID.id,
			name: 'Orchid',
			artists: ['Opeth'],
			releaseDate: null,
			albumType: null,
			totalTracks: 7,
		});
	});

	it('az előtag nélküli címet és csatornát változatlanul hagyja', () => {
		expect(
			toAlbumCandidate(playlist({ title: 'Orchid', channel: 'Candlelight' }))
		).toMatchObject({ name: 'Orchid', artists: ['Candlelight'] });
	});
});

describe('matchYoutubeAlbum (AC-1)', () => {
	it('az azonos című és előadójú albumot egyértelmű találatnak veszi', () => {
		expect(matchYoutubeAlbum(ALBUM, [ORCHID])).toEqual({
			status: 'matched',
			playlistId: ORCHID.id,
		});
	});

	it('a bizonytalan előadójú albumot csak felajánlja', () => {
		expect(
			matchYoutubeAlbum(ALBUM, [playlist({ channel: 'Opeth & Friends' })])
				.status
		).toBe('unsure');
	});

	it('más előadó albumát nem veszi találatnak', () => {
		expect(
			matchYoutubeAlbum(ALBUM, [playlist({ channel: 'Katatonia - Topic' })])
		).toEqual({ status: 'none', playlistId: null });
		expect(matchYoutubeAlbum(ALBUM, [])).toEqual({
			status: 'none',
			playlistId: null,
		});
	});
});

describe('rankYoutubeCandidates (AC-2)', () => {
	it('legfeljebb 5 jelöltet ad, a legjobbat elöl, a YouTube Music linkjével', () => {
		const candidates = [
			playlist({ id: 'OLAK5uy_far', channel: 'Opeth & Friends' }),
			...Array.from({ length: 6 }, (_, at) =>
				playlist({ id: `OLAK5uy_${at}`, title: 'Album - Orchid' })
			),
			playlist({ id: 'OLAK5uy_other', channel: 'Katatonia - Topic' }),
		];

		const ranked = rankYoutubeCandidates(ALBUM, candidates);

		expect(ranked).toHaveLength(MAX_SUGGESTIONS);
		expect(ranked.map((c) => c.playlistId)).not.toContain('OLAK5uy_other');
		expect(ranked[0]).toEqual({
			playlistId: 'OLAK5uy_0',
			title: 'Album - Orchid',
			channel: 'Opeth - Topic',
			thumbnailUrl: 'https://i.ytimg.com/x.jpg',
			itemCount: 7,
			url: 'https://music.youtube.com/playlist?list=OLAK5uy_0',
			score: expect.any(Number),
		});
		expect(ranked.every((c, at) => at === 0 || ranked[at - 1].score >= c.score)).toBe(
			true
		);
	});

	it('a küszöb alattit nem ajánlja fel', () => {
		expect(
			rankYoutubeCandidates(ALBUM, [
				playlist({ channel: 'Katatonia - Topic' }),
			])
		).toEqual([]);
	});
});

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
		youtubeVideoId: null,
		...overrides,
	});
	const item = (
		videoId: string,
		position: number,
		title: string
	): YoutubePlaylistItem => ({ videoId, position, title, durationMs: null });

	it('a saját számokat sorrendben párosítja; a meglévő azonosítójú és a pár nélküli nem választható', () => {
		const pairs = pairYoutubeSongs(
			[
				track('t2', 2, 'Forest of October'),
				track('t1', 1, 'In Mist She Was Standing'),
				track('t3', 3, 'The Twilight Is My Robe', {
					youtubeVideoId: 'ccccccccccc',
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
			[{ videoId: 'aaaaaaaaaaa', position: 0, title: 'Advent (Live)', durationMs: 302_000 }]
		);

		expect(pairs[0].video?.id).toBe('aaaaaaaaaaa');
	});
});
