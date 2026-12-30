/**
 * A YouTube Music-album és a számai párosítása a katalógussal (#138).
 *
 * A pontozás és a számpárosítás a Spotify-párosítás függvényei
 * (`spotify-match.ts`): ez a fájl csak a YouTube alakjait illeszti azokhoz. A
 * `spotify-match.ts`-t szándékosan nem bontjuk szét, és ő maga nem importál
 * semmit: a `tools/sync/backfill-spotify-ids.mjs` fordítás nélkül tölti be.
 *
 * Egy megadott YouTube Music-lista (`OLAK5uy_…`) elemei a pozíciójukkal
 * párosíthatók. Kereséssel viszont ilyen listát nem kapunk (#146): az album az előadó
 * Topic-csatornájának számaiból áll össze (ADR-007). Egy Topic-szám leírása:
 * `Provided to YouTube by <kiadó>`, üres sor, `<cím> · <előadó>[ · …]`, üres
 * sor, `<album>`, majd `℗ …`. Az album sora köti a számot az albumhoz; a
 * számok sorrendje nem az albumé, ezért csak cím szerint párosítunk.
 */

import {
	UNSURE_SCORE,
	matchAlbum,
	matchTracks,
	normalizeTitle,
	scoreAlbumCandidate,
} from './spotify-match';
import type {
	AlbumToMatch,
	SpotifyAlbumCandidate,
	SpotifyTrack,
} from './spotify-match';
import type {
	TopicChannel,
	TopicVideoDetails,
	YoutubePlaylistItem,
} from './youtube-client';
import type {
	YoutubeAlbumSuggestion,
	YoutubeMatchStatus,
	YoutubeSongPair,
	YoutubeTrackRecord,
} from './youtube-lookup';

/** Ennyi közelítő jelöltet adunk vissza legfeljebb. */
export const MAX_SUGGESTIONS = 5;

/** Egy listaelem a Spotify-számpárosítás számának alakjában. */
function toTrack(item: YoutubePlaylistItem): SpotifyTrack {
	// A nem játszható elem helyőrző: kitölti a helyét, de nem párosítható.
	return item.playable && item.videoId
		? {
				id: item.videoId,
				name: item.title,
				discNumber: 1,
				trackNumber: item.position + 1,
				durationMs: item.durationMs,
			}
		: {
				id: `unplayable:${item.position}`,
				name: '',
				discNumber: 1,
				trackNumber: item.position + 1,
				durationMs: null,
			};
}

/** A mi saját számaink (a ráadás nélkül) a párosítás alakjában, és a páraik. */
function pairSongs(
	tracks: YoutubeTrackRecord[],
	candidates: SpotifyTrack[],
	videos: Map<string, { id: string; title: string }>,
	options: { positional?: boolean } = {}
): YoutubeSongPair[] {
	const own = tracks
		.filter((track) => !track.releaseUid)
		.sort((a, b) => a.index - b.index);
	const matches = matchTracks(
		own.map((track) => ({
			uid: track.uid,
			name: track.name,
			index: track.index,
			durationSec: track.durationSec,
			spotifyTrackId: track.youtubeMusicVideoId,
		})),
		candidates,
		options
	);

	return own.map((track) => {
		const paired = matches[track.uid]
			? videos.get(matches[track.uid])
			: undefined;

		return {
			trackUid: track.uid,
			index: track.index,
			name: track.name,
			existingId: track.youtubeMusicVideoId,
			video: paired ?? null,
			selectable: !track.youtubeMusicVideoId && !!paired,
		};
	});
}

/**
 * Az album saját számai és a lista elemei egy-egy sorban. A kiadáshoz kötött
 * ráadásszámot nem párosítjuk; a meglévő azonosítójú vagy pár nélküli sor nem
 * választható. A YouTube-azonosító a `spotifyTrackId` helyére kerül: ott csak
 * annyit jelent, hogy „már van azonosítója”.
 */
export function pairYoutubeSongs(
	tracks: YoutubeTrackRecord[],
	items: YoutubePlaylistItem[]
): YoutubeSongPair[] {
	// Csak a játszható elemre mutató pár számít: a helyőrzőre esőt eldobjuk.
	const videos = new Map(
		items
			.filter((item) => item.playable && item.videoId)
			.map((item) => [
				item.videoId as string,
				{ id: item.videoId as string, title: item.title },
			])
	);

	return pairSongs(tracks, items.map(toTrack), videos);
}

/** Egy Topic-szám: a videó és a leírásából kiolvasott album sora. */
export interface TopicTrack {
	videoId: string;
	title: string;
	artists: string[];
	album: string;
	durationMs: number | null;
	thumbnailUrl: string | null;
}

/** Egy Topic-csatorna egy album sora a hozzá talált számokkal. */
export interface TopicAlbum {
	channelId: string;
	channel: string;
	album: string;
	tracks: TopicTrack[];
}

const PROVIDED_BY = /^Provided to YouTube by\s/;
const TRACK_SEPARATOR = ' · ';

/**
 * A Topic-szám leírásának első három blokkja: a cím, az előadók és az album
 * sora. Ami nem ilyen (rajongói feltöltés, klip), arra `null`.
 */
export function albumOfDescription(
	description: string
): { title: string; artists: string[]; album: string } | null {
	const blocks = description
		.split(/\r?\n\s*\r?\n/)
		.map((block) => block.trim());
	const [provided, credit, album] = blocks;

	if (
		!provided ||
		!PROVIDED_BY.test(provided) ||
		!credit?.includes(TRACK_SEPARATOR) ||
		!album ||
		album.includes('\n') ||
		album.startsWith('℗')
	) {
		return null;
	}

	const [title, ...artists] = credit
		.split(TRACK_SEPARATOR)
		.map((part) => part.trim());

	return title && artists.length ? { title, artists, album } : null;
}

/** A csatorna beágyazható Topic-számai; a többi videó kiesik. */
export function topicTracksOf(
	details: TopicVideoDetails[],
	channelId: string
): TopicTrack[] {
	return details.flatMap((detail) => {
		const line =
			detail.embeddable && detail.channelId === channelId
				? albumOfDescription(detail.description)
				: null;

		return line
			? [
					{
						videoId: detail.videoId,
						title: detail.title || line.title,
						artists: line.artists,
						album: line.album,
						durationMs: detail.durationMs,
						thumbnailUrl: detail.thumbnailUrl,
					},
				]
			: [];
	});
}

/** A számok album soronként, az első előfordulás sorrendjében. */
export function groupTopicAlbums(
	channel: TopicChannel,
	tracks: TopicTrack[]
): TopicAlbum[] {
	const albums = new Map<string, TopicAlbum>();

	for (const track of tracks) {
		const album = albums.get(track.album) ?? {
			channelId: channel.id,
			channel: channel.title,
			album: track.album,
			tracks: [],
		};

		if (!album.tracks.some((known) => known.videoId === track.videoId)) {
			album.tracks.push(track);
		}
		albums.set(track.album, album);
	}

	return [...albums.values()];
}

/** A YouTube Music link egy Topic-albumhoz: az első száma. */
export function youtubeMusicTrackUrl(videoId: string): string {
	return `https://music.youtube.com/watch?v=${videoId}`;
}

const topicKey = (album: TopicAlbum) => `${album.channelId}|${album.album}`;

/** Egy Topic-album a Spotify-pontozás jelöltjének alakjában. */
function toTopicCandidate(album: TopicAlbum): SpotifyAlbumCandidate {
	return {
		// A döntetlent az id dönti el: legyen állandó.
		id: topicKey(album),
		name: album.album,
		artists: [...new Set(album.tracks.flatMap((track) => track.artists))],
		releaseDate: null,
		albumType: null,
		totalTracks: album.tracks.length,
	};
}

function topicSuggestion(
	album: TopicAlbum,
	score: number
): YoutubeAlbumSuggestion {
	const first = album.tracks[0];

	return {
		source: {
			kind: 'topic',
			channelId: album.channelId,
			album: album.album,
		},
		playlistId: null,
		title: album.album,
		channel: album.channel,
		thumbnailUrl: first?.thumbnailUrl ?? null,
		itemCount: album.tracks.length,
		url: first ? youtubeMusicTrackUrl(first.videoId) : '',
		score,
	};
}

/** A közelítő Topic-albumok: a `UNSURE_SCORE` felettiek, a legjobbtól, legfeljebb `MAX_SUGGESTIONS`. */
export function rankTopicAlbums(
	album: AlbumToMatch,
	albums: TopicAlbum[]
): YoutubeAlbumSuggestion[] {
	return albums
		.filter((topic) => topic.tracks.length > 0)
		.map((topic) => ({
			topic,
			score: scoreAlbumCandidate(album, toTopicCandidate(topic)),
		}))
		.filter(({ score }) => score >= UNSURE_SCORE)
		.sort((a, b) => b.score - a.score)
		.slice(0, MAX_SUGGESTIONS)
		.map(({ topic, score }) => topicSuggestion(topic, score));
}

/**
 * A Topic-albumok közül a mienk: biztos találat a Spotify szabályaival
 * (`matchAlbum`), különben a jelöltek.
 */
export function matchTopicAlbum(
	album: AlbumToMatch,
	albums: TopicAlbum[]
): {
	status: YoutubeMatchStatus;
	album: TopicAlbum | null;
	candidates: YoutubeAlbumSuggestion[];
} {
	const playable = albums.filter((topic) => topic.tracks.length > 0);
	const match = matchAlbum(album, playable.map(toTopicCandidate));
	const found =
		match.status === 'matched' && match.candidate
			? playable.find((topic) => topicKey(topic) === match.candidate?.id)
			: undefined;

	if (found) {
		return { status: 'matched', album: found, candidates: [] };
	}

	const candidates = rankTopicAlbums(album, playable);

	return {
		status: candidates.length ? 'unsure' : 'none',
		album: null,
		candidates,
	};
}

/**
 * Az album saját számai és a Topic-album számai, csak cím szerint: a
 * Topic-számok sorrendje nem az albumé (`positional: false`).
 */
export function pairTopicSongs(
	tracks: YoutubeTrackRecord[],
	album: TopicAlbum
): YoutubeSongPair[] {
	const videos = new Map(
		album.tracks.map((track) => [
			track.videoId,
			{ id: track.videoId, title: track.title },
		])
	);

	return pairSongs(
		tracks,
		album.tracks.map((track, at) => ({
			id: track.videoId,
			name: track.title,
			discNumber: 1,
			trackNumber: at + 1,
			durationMs: track.durationMs,
		})),
		videos,
		{ positional: false }
	);
}

/** Egy szám a visszatöltés bemenetében (#145): a két YouTube-mezőjével. */
export interface YoutubeMusicMoveInput {
	uid: string;
	albumUid: string;
	/** A kiadáshoz kötött szám: a párosítás sem párosítja, ezért marad. */
	releaseUid?: string | null;
	youtubeVideoId: string | null;
	youtubeMusicVideoId: string | null;
}

/** Az album, amihez a szám tartozik: a neve és az előadója. */
export interface YoutubeMusicMoveAlbum {
	uid: string;
	name: string;
	artist: string;
}

export type YoutubeMusicMoveReason =
	| 'music-track'
	| 'music-id-filled'
	| 'release-track'
	| 'video-unreadable'
	| 'not-a-music-track'
	| 'other-album'
	| 'other-artist'
	| 'album-unknown';

/** A visszatöltés döntése egy számra: áthelyezi vagy hagyja, és miért. */
export interface YoutubeMusicMove {
	trackUid: string;
	videoId: string;
	decision: 'move' | 'stay';
	reason: YoutubeMusicMoveReason;
}

/**
 * Melyik nyilvános videó valójában a szám YouTube Music-száma (#145,
 * ADR-007). Csak az kerül át, aminek a leírása Topic-szám, az albumsora a
 * szám saját albuma, és a kreditjei között ott az album előadója; minden más
 * nyilvános videó marad. A kitöltött YouTube Music-azonosítóhoz nem nyúl, és
 * a kiadáshoz kötött számot sem helyezi át, mert a párosítás sem párosítja.
 * A neveket ugyanúgy veti össze, mint az `album-apply` (`normalizeTitle`).
 */
export function youtubeMusicMoves(
	tracks: YoutubeMusicMoveInput[],
	albums: YoutubeMusicMoveAlbum[],
	details: Pick<TopicVideoDetails, 'videoId' | 'description'>[]
): YoutubeMusicMove[] {
	const albumOf = new Map(albums.map((album) => [album.uid, album]));
	const descriptionOf = new Map(
		details.map((detail) => [detail.videoId, detail.description])
	);

	return tracks.flatMap((track) => {
		const videoId = track.youtubeVideoId?.trim();

		if (!videoId) return [];

		const stay = (reason: YoutubeMusicMoveReason): YoutubeMusicMove => ({
			trackUid: track.uid,
			videoId,
			decision: 'stay',
			reason,
		});

		if (track.youtubeMusicVideoId?.trim()) return [stay('music-id-filled')];

		if (track.releaseUid) return [stay('release-track')];

		const album = albumOf.get(track.albumUid);

		if (!album) return [stay('album-unknown')];

		const description = descriptionOf.get(videoId);

		if (description === undefined) return [stay('video-unreadable')];

		const parsed = albumOfDescription(description);

		if (!parsed) return [stay('not-a-music-track')];

		// A nem latin betűs vagy üres név üresre normalizálódik, és két üres
		// név nem egyezés: az ilyen szám marad.
		const albumName = normalizeTitle(album.name);

		if (!albumName || normalizeTitle(parsed.album) !== albumName) {
			return [stay('other-album')];
		}

		const artist = normalizeTitle(album.artist);

		if (
			!artist ||
			!parsed.artists.some((name) => normalizeTitle(name) === artist)
		) {
			return [stay('other-artist')];
		}

		return [
			{
				trackUid: track.uid,
				videoId,
				decision: 'move',
				reason: 'music-track',
			},
		];
	});
}
