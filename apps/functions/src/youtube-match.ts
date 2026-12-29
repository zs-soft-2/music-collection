/**
 * A YouTube Music-album és a számai párosítása a katalógussal (#138).
 *
 * A pontozás és a számpárosítás a Spotify-párosítás függvényei
 * (`spotify-match.ts`): ez a fájl csak a YouTube alakjait illeszti azokhoz. A
 * `spotify-match.ts`-t szándékosan nem bontjuk szét, és ő maga nem importál
 * semmit: a `tools/sync/backfill-spotify-ids.mjs` fordítás nélkül tölti be.
 *
 * Egy YouTube Music-album egy `OLAK5uy_…` lejátszási lista: a címe többnyire
 * „Album - <cím>”, a csatornája „<előadó> - Topic” (vagy a kiadó). A lista
 * feltöltési dátuma nem a megjelenés éve, ezért az évet nem adjuk át: egy
 * rossz év ne tolja el a jó albumot.
 */

import {
	UNSURE_SCORE,
	matchAlbum,
	matchTracks,
	scoreAlbumCandidate,
} from './spotify-match';
import type {
	AlbumToMatch,
	SpotifyAlbumCandidate,
	SpotifyTrack,
} from './spotify-match';
import type { YoutubePlaylist, YoutubePlaylistItem } from './youtube-client';
import type {
	YoutubeAlbumSuggestion,
	YoutubeMatchStatus,
	YoutubeSongPair,
	YoutubeTrackRecord,
} from './youtube-lookup';

/** Ennyi közelítő jelöltet adunk vissza legfeljebb. */
export const MAX_SUGGESTIONS = 5;

const ALBUM_PREFIX = /^album\s*[-–—:]\s*/i;
const TOPIC_SUFFIX = /\s*[-–—]\s*topic$/i;

/** A YouTube Music-album lejátszási listájának címe. */
export function youtubeMusicUrl(playlistId: string): string {
	return `https://music.youtube.com/playlist?list=${playlistId}`;
}

/** Egy lista a Spotify-pontozás jelöltjének alakjában. */
export function toAlbumCandidate(
	playlist: YoutubePlaylist
): SpotifyAlbumCandidate {
	return {
		id: playlist.id,
		name: playlist.title.replace(ALBUM_PREFIX, '').trim(),
		artists: [playlist.channel.replace(TOPIC_SUFFIX, '').trim()],
		releaseDate: null,
		albumType: null,
		totalTracks: playlist.itemCount,
	};
}

/** A legjobb lista, ha egyértelműen a mi albumunk; különben az állapot. */
export function matchYoutubeAlbum(
	album: AlbumToMatch,
	playlists: YoutubePlaylist[]
): { status: YoutubeMatchStatus; playlistId: string | null } {
	const match = matchAlbum(album, playlists.map(toAlbumCandidate));

	return match.status === 'matched' && match.candidate
		? { status: 'matched', playlistId: match.candidate.id }
		: { status: match.status, playlistId: null };
}

/** A közelítő találatok: a `UNSURE_SCORE` felettiek, a legjobbtól, legfeljebb `MAX_SUGGESTIONS`. */
export function rankYoutubeCandidates(
	album: AlbumToMatch,
	playlists: YoutubePlaylist[]
): YoutubeAlbumSuggestion[] {
	return playlists
		.map((playlist) => ({
			playlist,
			score: scoreAlbumCandidate(album, toAlbumCandidate(playlist)),
		}))
		.filter(({ score }) => score >= UNSURE_SCORE)
		.sort((a, b) => b.score - a.score)
		.slice(0, MAX_SUGGESTIONS)
		.map(({ playlist, score }) => ({
			playlistId: playlist.id,
			title: playlist.title,
			channel: playlist.channel,
			thumbnailUrl: playlist.thumbnailUrl,
			itemCount: playlist.itemCount,
			url: youtubeMusicUrl(playlist.id),
			score,
		}));
}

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
	const own = tracks
		.filter((track) => !track.releaseUid)
		.sort((a, b) => a.index - b.index);
	const matches = matchTracks(
		own.map((track) => ({
			uid: track.uid,
			name: track.name,
			index: track.index,
			durationSec: track.durationSec,
			spotifyTrackId: track.youtubeVideoId,
		})),
		items.map(toTrack)
	);
	// Csak a játszható elemre mutató pár számít: a helyőrzőre esőt eldobjuk.
	const byId = new Map(
		items
			.filter((item) => item.playable && item.videoId)
			.map((item) => [item.videoId as string, item])
	);

	return own.map((track) => {
		const paired = matches[track.uid]
			? byId.get(matches[track.uid])
			: undefined;

		return {
			trackUid: track.uid,
			index: track.index,
			name: track.name,
			existingId: track.youtubeVideoId,
			video: paired ? { id: paired.videoId as string, title: paired.title } : null,
			selectable: !track.youtubeVideoId && !!paired,
		};
	});
}
