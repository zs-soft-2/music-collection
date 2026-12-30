/**
 * A `youtubeLookup` callable tiszta magja (#138): az album, a szám és az
 * előadó űrlapjának YouTube-keresése. Nem importál Firebase-t: a hívó
 * jogosultság-ellenőrzése, a YouTube kliens, a számok olvasása és az írás
 * kívülről jön (`YoutubeLookupDeps`), így minden hálózat és adatbázis nélkül
 * tesztelhető.
 *
 * Három fajta kérés egy callable-ben, mert minden új function 0,5 vCPU-t eszik
 * a régió 20 vCPU-s kvótájából:
 * - `album-match`: YouTube Music-album (`OLAK5uy_…` lista) keresése, mentett
 *   albumnál a számok összevetésével. Soha nem ír.
 * - `album-apply`: a megerősített számpárok videóazonosítóját írja a `track`
 *   dokumentumokba, de csak azt, ami a listában tényleg ott van.
 * - `video-search`: nyilvános videók az albumhoz, a számhoz vagy az előadóhoz.
 *
 * A kliens (`libs/api`, `external/youtube-lookup.ts`) ugyanezeket az alakokat
 * tükrözi: a functions app külön npm projekt, a libs-ből nem importálhat, ezért
 * a két másolatot együtt kell tartani.
 */

import { YoutubeRequestError } from './youtube-client';
import {
	matchYoutubeAlbum,
	pairYoutubeSongs,
	rankYoutubeCandidates,
} from './youtube-match';
import type {
	TopicChannel,
	TopicTrackPage,
	TopicVideoDetails,
	YoutubePlaylist,
	YoutubePlaylistItem,
	YoutubeVideo,
} from './youtube-client';

/** Egy `album-apply` ennyi számot írhat legfeljebb. */
export const MAX_PAIRS = 500;
/** A szabad szöveges mezők (előadó, cím) leghosszabb alakja. */
const MAX_TEXT = 200;

/** A YouTube Music-album listája, amit írásnál elfogadunk. */
const ALBUM_PLAYLIST_ID = /^OLAK5uy_[A-Za-z0-9_-]{20,60}$/;
/** A már kiválasztott jelölt azonosítója az `album-match`-ben. */
const CHOSEN_PLAYLIST_ID = /^[A-Za-z0-9_-]{10,80}$/;
/** Egy YouTube-videó azonosítója. */
const VIDEO_ID = /^[A-Za-z0-9_-]{11}$/;

export type YoutubeLookupTarget = 'album' | 'track' | 'artist';

const TARGETS: readonly YoutubeLookupTarget[] = ['album', 'track', 'artist'];

/** Melyik fajta melyik jogosultságot kéri (az ADMIN mindegyiken átmegy). */
const PERMISSION_OF_TARGET: Record<YoutubeLookupTarget, string> = {
	album: 'updateAlbumEntity',
	track: 'updateTrackEntity',
	artist: 'updateArtistEntity',
};

export interface YoutubeSongWrite {
	trackUid: string;
	youtubeVideoId: string;
}

export interface YoutubeAlbumMatchRequest {
	kind: 'album-match';
	artist: string;
	name: string;
	year: number | null;
	/** Megvan, ha az album már el van mentve: ekkor a számok is összevetődnek. */
	albumUid: string | null;
	/** Megvan, ha az admin már választott egy jelöltet: a keresés kimarad. */
	playlistId: string | null;
}

export interface YoutubeAlbumApplyRequest {
	kind: 'album-apply';
	albumUid: string;
	playlistId: string;
	pairs: YoutubeSongWrite[];
}

export interface YoutubeVideoSearchRequest {
	kind: 'video-search';
	target: YoutubeLookupTarget;
	artist: string;
	album: string | null;
	track: string | null;
}

export type YoutubeLookupRequest =
	| YoutubeAlbumMatchRequest
	| YoutubeAlbumApplyRequest
	| YoutubeVideoSearchRequest;

/** Egy YouTube Music-album jelölt az űrlap listájához. */
export interface YoutubeAlbumSuggestion {
	playlistId: string;
	title: string;
	channel: string;
	thumbnailUrl: string | null;
	itemCount: number | null;
	url: string;
	score: number;
}

/** A mi számunk és a hozzá talált videó egy sorban. */
export interface YoutubeSongPair {
	trackUid: string;
	index: number;
	name: string;
	existingId: string | null;
	video: { id: string; title: string } | null;
	/** Hamis, ha a számnak már van azonosítója, vagy nem találtunk párt. */
	selectable: boolean;
}

export type YoutubeMatchStatus = 'matched' | 'unsure' | 'none';

export interface YoutubeAlbumMatchResponse {
	status: YoutubeMatchStatus;
	playlistId: string | null;
	/** Közelítő jelöltek, a legjobb elöl, legfeljebb 5; egyértelmű találatnál üres. */
	candidates: YoutubeAlbumSuggestion[];
	/** Null, ha nincs album-uid vagy lista. */
	songs: YoutubeSongPair[] | null;
}

export interface YoutubeAlbumApplyResponse {
	written: number;
	skipped: number;
}

export type YoutubeVideoResult = YoutubeVideo;

export interface YoutubeVideoSearchResponse {
	videos: YoutubeVideoResult[];
}

export type YoutubeLookupResponse =
	| YoutubeAlbumMatchResponse
	| YoutubeAlbumApplyResponse
	| YoutubeVideoSearchResponse;

/** Egy `track` dokumentum, amennyit a párosításhoz olvasunk belőle. */
export interface YoutubeTrackRecord {
	uid: string;
	albumUid: string;
	/** Kiadáshoz kötött ráadás-számnál megvan; azt nem párosítjuk. */
	releaseUid: string | null;
	index: number;
	name: string;
	durationSec: number | null;
	youtubeVideoId: string | null;
}

/** A YouTube kliensből amennyit használunk. */
export interface YoutubeSearch {
	searchPlaylists(query: string): Promise<YoutubePlaylist[]>;
	playlistItems(playlistId: string): Promise<YoutubePlaylistItem[]>;
	searchVideos(query: string): Promise<YoutubeVideo[]>;
	topicChannels(artist: string): Promise<TopicChannel[]>;
	searchTopicTracks(
		channelId: string,
		album: string,
		pageToken?: string | null
	): Promise<TopicTrackPage>;
	trackDetails(ids: string[]): Promise<TopicVideoDetails[]>;
}

export interface YoutubeLookupDeps {
	/** A hívó jogosultságát ellenőrzi; hibával áll meg, ha nincs meg. */
	requireCaller(permission: string): Promise<unknown>;
	youtube: YoutubeSearch;
	tracks: { ofAlbum(albumUid: string): Promise<YoutubeTrackRecord[]> };
	/** Az azonosítókat írja; visszaadja, hányat írt tényleg. */
	writer: { write(writes: YoutubeSongWrite[]): Promise<number> };
}

/** A kérés alakja hibás: a hívónak `invalid-argument`. */
export class InvalidYoutubeRequest extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'InvalidYoutubeRequest';
	}
}

/** A lista vagy az album számai nincsenek meg az íráshoz: `not-found`. */
export class YoutubePlaylistNotFound extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'YoutubePlaylistNotFound';
	}
}

export type YoutubeErrorCode =
	'invalid-argument' | 'not-found' | 'resource-exhausted' | 'unavailable';

/** A napi keret kimerülésének okai a YouTube válaszában. */
const QUOTA_REASONS = new Set(['quotaExceeded', 'dailyLimitExceeded']);

/**
 * A hiba, amit a callable a hívónak visszaad. Az üzenet fix szöveg: a YouTube
 * saját hibaüzenete és a kulcs sosem kerül bele.
 */
export function mapYoutubeError(error: unknown): {
	code: YoutubeErrorCode;
	message: string;
} {
	if (error instanceof InvalidYoutubeRequest) {
		return { code: 'invalid-argument', message: error.message };
	}

	if (error instanceof YoutubePlaylistNotFound) {
		return { code: 'not-found', message: error.message };
	}

	if (error instanceof YoutubeRequestError) {
		if (error.reason && QUOTA_REASONS.has(error.reason)) {
			return {
				code: 'resource-exhausted',
				message: 'A YouTube napi keresési kerete elfogyott.',
			};
		}

		if (error.status === 400) {
			return {
				code: 'invalid-argument',
				message: 'A YouTube nem fogadta el a keresést.',
			};
		}

		if (error.status === 404) {
			return {
				code: 'not-found',
				message: 'A YouTube-lista nem található.',
			};
		}
	}

	return { code: 'unavailable', message: 'A YouTube most nem érhető el.' };
}

/**
 * A kért jogosultság a nyers kérésből, még az értelmezés előtt: a hibás kérés
 * is előbb jogosultság-ellenőrzésbe fut. Ismeretlen fajta az album szerkesztését
 * kéri.
 */
export function youtubeLookupPermission(data: unknown): string {
	const input = (
		typeof data === 'object' && data !== null ? data : {}
	) as Record<string, unknown>;
	const target = input['target'];

	if (
		input['kind'] === 'video-search' &&
		typeof target === 'string' &&
		(TARGETS as readonly string[]).includes(target)
	) {
		return PERMISSION_OF_TARGET[target as YoutubeLookupTarget];
	}

	return PERMISSION_OF_TARGET.album;
}

function text(value: unknown, field: string, required: true): string;
function text(value: unknown, field: string, required: false): string | null;
function text(value: unknown, field: string, required: boolean): string | null {
	const trimmed = typeof value === 'string' ? value.trim() : '';

	if (trimmed.length > MAX_TEXT) {
		throw new InvalidYoutubeRequest(
			`A(z) ${field} legfeljebb ${MAX_TEXT} karakter lehet.`
		);
	}

	if (!trimmed) {
		if (required) {
			throw new InvalidYoutubeRequest(`A(z) ${field} kötelező.`);
		}

		return null;
	}

	return trimmed;
}

function matching(
	value: unknown,
	pattern: RegExp,
	field: string
): string | null {
	const id = typeof value === 'string' ? value.trim() : '';

	if (!id) return null;

	if (!pattern.test(id)) {
		throw new InvalidYoutubeRequest(`A(z) ${field} nem YouTube-azonosító.`);
	}

	return id;
}

/** A nyers kérés → típusos kérés, vagy `InvalidYoutubeRequest`. */
export function parseYoutubeLookupRequest(data: unknown): YoutubeLookupRequest {
	const input = (
		typeof data === 'object' && data !== null ? data : {}
	) as Record<string, unknown>;

	if (input['kind'] === 'album-match') {
		const year = Number(input['year']);

		return {
			kind: 'album-match',
			artist: text(input['artist'], 'előadó', true),
			name: text(input['name'], 'album címe', true),
			year: Number.isFinite(year) && year > 0 ? Math.trunc(year) : null,
			albumUid: text(input['albumUid'], 'album azonosítója', false),
			playlistId: matching(
				input['playlistId'],
				CHOSEN_PLAYLIST_ID,
				'playlistId'
			),
		};
	}

	if (input['kind'] === 'album-apply') {
		const albumUid = text(input['albumUid'], 'album azonosítója', true);
		const playlistId = matching(
			input['playlistId'],
			ALBUM_PLAYLIST_ID,
			'playlistId'
		);
		const rawPairs = Array.isArray(input['pairs']) ? input['pairs'] : [];

		if (!playlistId) {
			throw new InvalidYoutubeRequest('A YouTube Music-album kötelező.');
		}

		if (!rawPairs.length || rawPairs.length > MAX_PAIRS) {
			throw new InvalidYoutubeRequest(
				`A párok száma 1 és ${MAX_PAIRS} között lehet.`
			);
		}

		const pairs = rawPairs.map((pair) => {
			const record = (pair ?? {}) as Record<string, unknown>;
			const trackUid = text(record['trackUid'], 'szám azonosítója', true);
			const youtubeVideoId = matching(
				record['youtubeVideoId'],
				VIDEO_ID,
				'youtubeVideoId'
			);

			if (!youtubeVideoId) {
				throw new InvalidYoutubeRequest(
					'Minden párnak kell videóazonosító.'
				);
			}

			return { trackUid, youtubeVideoId };
		});

		return { kind: 'album-apply', albumUid, playlistId, pairs };
	}

	if (input['kind'] === 'video-search') {
		const target = input['target'];

		if (
			typeof target !== 'string' ||
			!(TARGETS as readonly string[]).includes(target)
		) {
			throw new InvalidYoutubeRequest('Ismeretlen keresési cél.');
		}

		return {
			kind: 'video-search',
			target: target as YoutubeLookupTarget,
			artist: text(input['artist'], 'előadó', true),
			album: text(input['album'], 'album címe', false),
			track: text(input['track'], 'szám címe', false),
		};
	}

	throw new InvalidYoutubeRequest('Ismeretlen kérés.');
}

/**
 * A kérés kiszolgálása. A jogosultságot mindenek előtt ellenőrzi, a kérést
 * csak utána olvassa.
 */
export async function handleYoutubeLookup(
	data: unknown,
	deps: YoutubeLookupDeps
): Promise<YoutubeLookupResponse> {
	await deps.requireCaller(youtubeLookupPermission(data));

	const request = parseYoutubeLookupRequest(data);

	switch (request.kind) {
		case 'album-match':
			return matchYoutubeAlbumRequest(request, deps);
		case 'album-apply':
			return applyYoutubeTrackIds(request, deps);
		case 'video-search':
			return searchYoutubeVideos(request, deps);
	}
}

/** A videókeresés legfeljebb ennyi találatot ad. */
const MAX_VIDEOS = 10;

async function songsOf(
	albumUid: string | null,
	playlistId: string,
	deps: YoutubeLookupDeps
): Promise<YoutubeSongPair[] | null> {
	if (!albumUid) return null;

	const [tracks, items] = await Promise.all([
		deps.tracks.ofAlbum(albumUid),
		deps.youtube.playlistItems(playlistId),
	]);

	return pairYoutubeSongs(tracks, items);
}

async function matchYoutubeAlbumRequest(
	request: YoutubeAlbumMatchRequest,
	deps: YoutubeLookupDeps
): Promise<YoutubeAlbumMatchResponse> {
	// A kérésben hozott listát az ember már kiválasztotta: nincs keresés.
	if (request.playlistId) {
		return {
			status: 'matched',
			playlistId: request.playlistId,
			candidates: [],
			songs: await songsOf(request.albumUid, request.playlistId, deps),
		};
	}

	const playlists = await deps.youtube.searchPlaylists(
		`${request.artist} ${request.name}`
	);
	const album = {
		name: request.name,
		artist: request.artist,
		year: request.year,
		trackCount: null,
	};
	const match = matchYoutubeAlbum(album, playlists);

	if (match.status === 'matched' && match.playlistId) {
		let songs: YoutubeSongPair[] | null = null;

		try {
			songs = await songsOf(request.albumUid, match.playlistId, deps);
		} catch {
			// A keresés (100 egység) már megtalálta a listát: a számok olvasásának
			// hibája ezt nem veszi el. A számok a kitöltött listával később is
			// párosíthatók.
			songs = null;
		}

		return {
			status: 'matched',
			playlistId: match.playlistId,
			candidates: [],
			songs,
		};
	}

	const candidates = rankYoutubeCandidates(album, playlists);

	return {
		status: candidates.length > 0 ? 'unsure' : 'none',
		playlistId: null,
		candidates,
		songs: null,
	};
}

/**
 * A megerősített párok írása. Csak az a pár megy át, amelyiknek a száma ehhez
 * az albumhoz tartozik, nem kiadáshoz kötött, még nincs videója, és a videó
 * tényleg eleme a listának; a többi kihagyott. A tranzakcióban közben
 * kitöltött szám is kihagyottnak számít.
 */
async function applyYoutubeTrackIds(
	request: YoutubeAlbumApplyRequest,
	deps: YoutubeLookupDeps
): Promise<YoutubeAlbumApplyResponse> {
	const [tracks, items] = await Promise.all([
		deps.tracks.ofAlbum(request.albumUid),
		deps.youtube.playlistItems(request.playlistId),
	]);

	// Csak a játszható videó írható: a törölt/privát elem nem számít.
	const inPlaylist = new Set(
		items
			.filter((item) => item.playable && item.videoId)
			.map((item) => item.videoId as string)
	);

	if (inPlaylist.size === 0) {
		throw new YoutubePlaylistNotFound('A YouTube-lista üres vagy eltűnt.');
	}

	if (tracks.length === 0) {
		throw new YoutubePlaylistNotFound('Az albumnak nincsenek számai.');
	}

	const own = new Map(
		tracks
			.filter((track) => track.albumUid === request.albumUid)
			.map((track) => [track.uid, track])
	);
	const seen = new Set<string>();
	const accepted = request.pairs.filter((pair) => {
		const track = own.get(pair.trackUid);
		const fresh = !seen.has(pair.trackUid);

		seen.add(pair.trackUid);

		return (
			fresh &&
			!!track &&
			!track.releaseUid &&
			!track.youtubeVideoId &&
			inPlaylist.has(pair.youtubeVideoId)
		);
	});
	const written = accepted.length > 0 ? await deps.writer.write(accepted) : 0;

	return { written, skipped: request.pairs.length - written };
}

async function searchYoutubeVideos(
	request: YoutubeVideoSearchRequest,
	deps: YoutubeLookupDeps
): Promise<YoutubeVideoSearchResponse> {
	const query = [request.artist, request.album, request.track]
		.filter(Boolean)
		.join(' ');
	const videos = await deps.youtube.searchVideos(query);

	return { videos: videos.slice(0, MAX_VIDEOS) };
}
