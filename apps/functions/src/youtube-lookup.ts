/**
 * A `youtubeLookup` callable tiszta magja (#138): az album, a szám és az
 * előadó űrlapjának YouTube-keresése. Nem importál Firebase-t: a hívó
 * jogosultság-ellenőrzése, a YouTube kliens, a számok olvasása és az írás
 * kívülről jön (`YoutubeLookupDeps`), így minden hálózat és adatbázis nélkül
 * tesztelhető.
 *
 * Három fajta kérés egy callable-ben, mert minden új function 0,5 vCPU-t eszik
 * a régió 20 vCPU-s kvótájából:
 * - `album-match`: az album YouTube Musicja az előadó Topic-csatornájából
 *   (ADR-007, #146), vagy egy megadott `OLAK5uy_…` listából; mentett albumnál
 *   a számok összevetésével. Soha nem ír.
 * - `album-apply`: a megerősített számpárok videóazonosítóját írja a `track`
 *   dokumentumokba, de csak azt, ami a forrásban tényleg ott van.
 * - `video-search`: nyilvános videók az albumhoz, a számhoz vagy az előadóhoz.
 *
 * A kliens (`libs/api`, `external/youtube-lookup.ts`) ugyanezeket az alakokat
 * tükrözi: a functions app külön npm projekt, a libs-ből nem importálhat, ezért
 * a két másolatot együtt kell tartani.
 */

import { normalizeTitle } from './spotify-match';
import { YoutubeRequestError } from './youtube-client';
import {
	MAX_SUGGESTIONS,
	TopicAlbum,
	groupTopicAlbums,
	matchTopicAlbum,
	pairTopicSongs,
	pairYoutubeSongs,
	topicTracksOf,
} from './youtube-match';
import type {
	TopicChannel,
	TopicTrackPage,
	TopicVideoDetails,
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
/** Egy YouTube-csatorna azonosítója. */
const CHANNEL_ID = /^UC[A-Za-z0-9_-]{22}$/;
/** Egy album-keresés legfeljebb ennyi `search.list`-et kér (100 egység darabja). */
const MAX_ALBUM_SEARCHES = 3;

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
	/** A szám YouTube Music-azonosítója (#145); a nyilvános videó külön mező. */
	youtubeMusicVideoId: string;
}

export interface YoutubeAlbumMatchRequest {
	kind: 'album-match';
	artist: string;
	name: string;
	year: number | null;
	/** Megvan, ha az album már el van mentve: ekkor a számok is összevetődnek. */
	albumUid: string | null;
	/**
	 * Megvan, ha az admin már választott (jelölt, vagy a kitöltött lista): a
	 * keresés kimarad. A régi kliens `playlistId`-ja lista-forrásnak számít.
	 */
	source: YoutubeAlbumSource | null;
}

export interface YoutubeAlbumApplyRequest {
	kind: 'album-apply';
	albumUid: string;
	/** A forrás, amivel a számokat párosították (a régi `playlistId` lista-forrás). */
	source: YoutubeAlbumSource;
	pairs: YoutubeSongWrite[];
}

export interface YoutubeVideoSearchRequest {
	kind: 'video-search';
	target: YoutubeLookupTarget;
	artist: string;
	album: string | null;
	track: string | null;
	/**
	 * A keresett szám hossza másodpercben, ha egyetlen számot keresünk (#151):
	 * az ehhez közeli hosszú jelöltet a rangsor előrébb sorolja. Album- és
	 * előadó-keresésnél `null`.
	 */
	durationSec: number | null;
}

export type YoutubeLookupRequest =
	| YoutubeAlbumMatchRequest
	| YoutubeAlbumApplyRequest
	| YoutubeVideoSearchRequest;

/**
 * Honnan jön az album YouTube Musicja (#146, ADR-007): az előadó
 * Topic-csatornájának egy album sora, vagy egy bemásolt `OLAK5uy_…` lista.
 */
export type YoutubeAlbumSource =
	| { kind: 'topic'; channelId: string; album: string }
	| { kind: 'playlist'; playlistId: string };

/** Egy YouTube Music-album jelölt az űrlap listájához. */
export interface YoutubeAlbumSuggestion {
	source: YoutubeAlbumSource;
	/** A lista a `playlist` forrásnál; Topic-albumnál `null` (a régi kliens ezt olvassa). */
	playlistId: string | null;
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
	/** A találat forrása; jelölteknél és találat nélkül `null`. */
	source: YoutubeAlbumSource | null;
	/** Csak a lista-forrásnál (a régi kliens ezt olvassa). */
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
	/**
	 * A szám YouTube Music-azonosítója (#145). A nyilvános videót
	 * (`youtubeVideoId`) a párosítás nem olvassa.
	 */
	youtubeMusicVideoId: string | null;
}

const textOrNull = (value: unknown): string | null =>
	typeof value === 'string' && value.trim() ? value.trim() : null;

/**
 * Egy `track` dokumentum a párosítás alakjában. A régi számokon a
 * `youtubeMusicVideoId` hiányzik: az `null`.
 */
export function youtubeTrackRecordOf(
	uid: string,
	data: Record<string, unknown>
): YoutubeTrackRecord {
	return {
		uid,
		albumUid: String(data['albumUid'] ?? ''),
		releaseUid: textOrNull(data['releaseUid']),
		index: Number(data['index']) || 0,
		name: String(data['name'] ?? ''),
		durationSec:
			typeof data['durationSec'] === 'number'
				? data['durationSec']
				: null,
		youtubeMusicVideoId: textOrNull(data['youtubeMusicVideoId']),
	};
}

/** A YouTube kliensből amennyit használunk. */
export interface YoutubeSearch {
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
	/**
	 * Az album YouTube Music-listája (`OLAK5uy_…`) a YouTube Music saját
	 * keresőjéből; `null`, ha nincs egyértelmű. Nélküle a lista üres marad.
	 */
	youtubeMusic?: {
		albumPlaylist(artist: string, name: string): Promise<string | null>;
	};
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
/** Elfogyott a YouTube napi kerete. */
const isQuotaError = (error: unknown): boolean =>
	error instanceof YoutubeRequestError &&
	!!error.reason &&
	QUOTA_REASONS.has(error.reason);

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

/**
 * Az album forrása: a `source` objektum, vagy a régi `playlistId` mint
 * lista-forrás. `playlistPattern` a lista azonosítójának mintája.
 */
function albumSource(
	value: unknown,
	legacyPlaylistId: unknown,
	playlistPattern: RegExp
): YoutubeAlbumSource | null {
	if (value === null || value === undefined) {
		const playlistId = matching(
			legacyPlaylistId,
			playlistPattern,
			'playlistId'
		);

		return playlistId ? { kind: 'playlist', playlistId } : null;
	}

	const source = (typeof value === 'object' ? value : {}) as Record<
		string,
		unknown
	>;

	if (source['kind'] === 'topic') {
		const channelId = matching(
			source['channelId'],
			CHANNEL_ID,
			'channelId'
		);

		if (!channelId) {
			throw new InvalidYoutubeRequest('A Topic-csatorna kötelező.');
		}

		return {
			kind: 'topic',
			channelId,
			album: text(source['album'], 'album sora', true),
		};
	}

	if (source['kind'] === 'playlist') {
		const playlistId = matching(
			source['playlistId'],
			playlistPattern,
			'playlistId'
		);

		if (!playlistId) {
			throw new InvalidYoutubeRequest('A lista azonosítója kötelező.');
		}

		return { kind: 'playlist', playlistId };
	}

	throw new InvalidYoutubeRequest('Ismeretlen YouTube Music-forrás.');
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
			source: albumSource(
				input['source'],
				input['playlistId'],
				CHOSEN_PLAYLIST_ID
			),
		};
	}

	if (input['kind'] === 'album-apply') {
		const albumUid = text(input['albumUid'], 'album azonosítója', true);
		const source = albumSource(
			input['source'],
			input['playlistId'],
			ALBUM_PLAYLIST_ID
		);
		const rawPairs = Array.isArray(input['pairs']) ? input['pairs'] : [];

		if (!source) {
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
			const youtubeMusicVideoId = matching(
				record['youtubeMusicVideoId'],
				VIDEO_ID,
				'youtubeMusicVideoId'
			);

			if (!youtubeMusicVideoId) {
				throw new InvalidYoutubeRequest(
					'Minden párnak kell videóazonosító.'
				);
			}

			return { trackUid, youtubeMusicVideoId };
		});

		return { kind: 'album-apply', albumUid, source, pairs };
	}

	if (input['kind'] === 'video-search') {
		const target = input['target'];

		if (
			typeof target !== 'string' ||
			!(TARGETS as readonly string[]).includes(target)
		) {
			throw new InvalidYoutubeRequest('Ismeretlen keresési cél.');
		}

		const durationSec = input['durationSec'];

		return {
			kind: 'video-search',
			target: target as YoutubeLookupTarget,
			artist: text(input['artist'], 'előadó', true),
			album: text(input['album'], 'album címe', false),
			track: text(input['track'], 'szám címe', false),
			durationSec:
				typeof durationSec === 'number' && durationSec > 0
					? durationSec
					: null,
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

/** A videókeresés legfeljebb ennyi találatot ad vissza, rangsor szerint (#151). */
const MAX_VIDEOS = 15;

/**
 * Címszavak, amelyek tipikusan nem a keresett hivatalos videót jelzik (#151):
 * reakció, live, cover, lyrics stb. Levonást csak akkor adnak, ha a keresett
 * szöveg maga nem kérte őket (pl. egy „Live” című szám keresésekor nincs
 * büntetés).
 */
const NOISE_TERMS = [
	'reaction',
	'react',
	'live',
	'lyric',
	'lyrics',
	'cover',
	'full album',
	'instrumental',
	'karaoke',
	'remix',
	'8d',
	'slowed',
	'nightcore',
	'tutorial',
	'lesson',
	'how to play',
	'backing track',
	'playthrough',
];

/** Kisbetűsít, ékezetet bont, és minden nem alfanumerikus jelet szóközzé tesz. */
function normalizeVideoText(value: string): string {
	return value
		.toLowerCase()
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim();
}

function videoTextTokens(value: string): string[] {
	const normalized = normalizeVideoText(value);

	return normalized ? normalized.split(' ') : [];
}

/**
 * Egy videójelölt relevancia-pontja a keresett előadó/album/szám alapján (#151).
 * Minél nagyobb, annál előrébb kerül. Tiszta függvény, a nyers YouTube-sorrendet
 * nem veszi figyelembe (a holtversenyt a hívó dönti el az eredeti sorrenddel).
 */
export function scoreVideoResult(
	video: YoutubeVideo,
	request: YoutubeVideoSearchRequest
): number {
	const normalizedTitle = normalizeVideoText(video.title);
	const titleWords = new Set(videoTextTokens(video.title));
	const wantedText = normalizeVideoText(
		[request.artist, request.album, request.track].filter(Boolean).join(' ')
	);
	const wantedWords = wantedText ? wantedText.split(' ') : [];

	let score = 0;

	// A keresett szavak hányad része szerepel a címben.
	if (wantedWords.length) {
		const present = wantedWords.filter((word) =>
			titleWords.has(word)
		).length;
		score += (present / wantedWords.length) * 100;
	}

	// A szám neve a legfontosabb: ha minden szava megvan a címben, bónusz.
	const trackWords = request.track ? videoTextTokens(request.track) : [];

	if (
		trackWords.length &&
		trackWords.every((word) => titleWords.has(word))
	) {
		score += 40;
	}

	// A csatorna típusa: a „- Topic” a hivatalos hang, a VEVO a hivatalos videó,
	// az előadó nevét viselő csatorna is előnyben.
	const channel = normalizeVideoText(video.channel);
	const artist = normalizeVideoText(request.artist);

	if (channel.endsWith(' topic')) {
		score += 50;
	}

	if (channel.includes('vevo')) {
		score += 40;
	}

	if (artist && channel.includes(artist)) {
		score += 25;
	}

	// Zajos címszavak levonása, kivéve amit maga a keresés kért.
	for (const term of NOISE_TERMS) {
		const normalizedTerm = normalizeVideoText(term);

		if (
			normalizedTitle.includes(normalizedTerm) &&
			!wantedText.includes(normalizedTerm)
		) {
			score -= 30;
		}
	}

	// A kért szám hosszához közeli videó előnyben, a nagyon eltérő hátrányban.
	if (request.durationSec && video.durationSec) {
		const diff = Math.abs(video.durationSec - request.durationSec);

		if (diff <= 10) {
			score += 30;
		} else if (diff <= 30) {
			score += 10;
		} else if (diff > 90) {
			score -= 20;
		}
	}

	return score;
}

/**
 * A jelölteket relevancia szerint rangsorolja (#151). A holtversenyt az eredeti
 * (YouTube relevancia-) sorrend dönti el, így a rendezés stabil.
 */
export function rankVideoResults(
	videos: YoutubeVideo[],
	request: YoutubeVideoSearchRequest
): YoutubeVideo[] {
	return videos
		.map((video, at) => ({
			video,
			at,
			score: scoreVideoResult(video, request),
		}))
		.sort((left, right) => right.score - left.score || left.at - right.at)
		.map((entry) => entry.video);
}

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

/** A csatorna egy keresési lapjának Topic-albumai, az eddigi számokkal együtt. */
async function readTopicPage(
	channel: { id: string; title: string },
	album: string,
	pageToken: string | null,
	known: TopicAlbum[],
	deps: YoutubeLookupDeps
): Promise<{ albums: TopicAlbum[]; nextPageToken: string | null }> {
	const page = await deps.youtube.searchTopicTracks(
		channel.id,
		album,
		pageToken
	);
	const details = page.ids.length
		? await deps.youtube.trackDetails(page.ids)
		: [];
	const tracks = [
		...known.flatMap((topic) => topic.tracks),
		...topicTracksOf(details, channel.id),
	];

	return {
		albums: groupTopicAlbums(channel, tracks),
		nextPageToken: page.nextPageToken,
	};
}

/**
 * A Topic-album listája a YouTube Music keresőjéből. A hibája nem rontja el a
 * találatot: lista nélkül a számok párosítása ugyanúgy megy.
 */
async function albumPlaylistOf(
	deps: YoutubeLookupDeps,
	artist: string,
	album: string
): Promise<string | null> {
	if (!deps.youtubeMusic) return null;

	return deps.youtubeMusic.albumPlaylist(artist, album).catch(() => null);
}

const sameAlbumLine = (a: string, b: string) =>
	normalizeTitle(a) === normalizeTitle(b);

const ownSongs = (tracks: YoutubeTrackRecord[]) =>
	tracks.filter((track) => !track.releaseUid);

async function matchYoutubeAlbumRequest(
	request: YoutubeAlbumMatchRequest,
	deps: YoutubeLookupDeps
): Promise<YoutubeAlbumMatchResponse> {
	const source = request.source;

	// A kérésben hozott listát az ember már kiválasztotta: nincs keresés.
	if (source?.kind === 'playlist') {
		return {
			status: 'matched',
			source,
			playlistId: source.playlistId,
			candidates: [],
			songs: await songsOf(request.albumUid, source.playlistId, deps),
		};
	}

	// A saját számok a pontozáshoz (darabszám) és a párosításhoz kellenek; ha
	// nem olvashatók, a találat attól még találat, csak számok nélkül.
	const tracks: YoutubeTrackRecord[] | null | undefined = request.albumUid
		? await deps.tracks.ofAlbum(request.albumUid).catch(() => undefined)
		: null;
	/**
	 * Egy Topic-album számai. Ha megvan az album saját YouTube Music-listája,
	 * az párosít: a sorrendje az albumé, így az eltérő című szám
	 * (`C.O.T.L.O.D.` és `Curse of the Legions of Death`) a helye és a hossza
	 * alapján is párt kap (#150). A Topic-számok keresési sorrendben jönnek,
	 * ezért csak cím szerint párosíthatók; ezek csak akkor maradnak, ha
	 * nincs lista, vagy nem olvasható. A kimerült kvóta nem olvashatatlan
	 * lista: hiba marad.
	 */
	const songsFor = async (
		album: TopicAlbum,
		playlistId: string | null
	): Promise<YoutubeSongPair[] | null> => {
		if (!tracks) return null;

		if (playlistId) {
			const items = await deps.youtube
				.playlistItems(playlistId)
				.catch((error: unknown) => {
					if (isQuotaError(error)) throw error;

					return null;
				});

			if (items?.some((item) => item.playable && item.videoId)) {
				return pairYoutubeSongs(tracks, items);
			}
		}

		return pairTopicSongs(tracks, album);
	};

	/** A biztos Topic-album mint válasz, a listájával, ha van. */
	const matchedTopic = async (
		album: TopicAlbum
	): Promise<YoutubeAlbumMatchResponse> => {
		const playlistId = await albumPlaylistOf(
			deps,
			request.artist,
			album.album
		);

		return {
			status: 'matched',
			source: {
				kind: 'topic',
				channelId: album.channelId,
				album: album.album,
			},
			playlistId,
			candidates: [],
			songs: await songsFor(album, playlistId),
		};
	};

	// A választott Topic-album: csak az album sorát olvassuk újra.
	if (source?.kind === 'topic') {
		const channel = { id: source.channelId, title: '' };
		const { albums } = await readTopicPage(
			channel,
			source.album,
			null,
			[],
			deps
		);
		const chosen = albums.find((topic) =>
			sameAlbumLine(topic.album, source.album)
		);

		if (!chosen) {
			throw new YoutubePlaylistNotFound(
				'Az album sora eltűnt a csatornáról.'
			);
		}

		return matchedTopic(chosen);
	}

	const ownCount = tracks ? ownSongs(tracks).length : null;
	const album = {
		name: request.name,
		artist: request.artist,
		year: request.year,
		trackCount: ownCount || null,
	};
	const channels = await deps.youtube.topicChannels(request.artist);
	let searches = 1;
	const candidates: YoutubeAlbumMatchResponse['candidates'] = [];

	for (const channel of channels) {
		if (searches >= MAX_ALBUM_SEARCHES) break;

		let page = await readTopicPage(channel, request.name, null, [], deps);
		searches++;
		let match = matchTopicAlbum(album, page.albums);

		// Egy lap 50 videó; ha a talált album rövidebb a mienknél, és van még
		// lap, egyet még olvasunk (mentetlen albumnál nincs mihez mérni).
		if (
			match.album &&
			ownCount &&
			match.album.tracks.length < ownCount &&
			page.nextPageToken &&
			searches < MAX_ALBUM_SEARCHES
		) {
			page = await readTopicPage(
				channel,
				request.name,
				page.nextPageToken,
				page.albums,
				deps
			);
			searches++;
			match = matchTopicAlbum(album, page.albums);
		}

		if (match.status === 'matched' && match.album) {
			return matchedTopic(match.album);
		}

		candidates.push(...match.candidates);
	}

	const ranked = candidates
		.sort((a, b) => b.score - a.score)
		.slice(0, MAX_SUGGESTIONS);

	return {
		status: ranked.length > 0 ? 'unsure' : 'none',
		source: null,
		playlistId: null,
		candidates: ranked,
		songs: null,
	};
}

/**
 * A megerősített párok írása. Csak az a pár megy át, amelyiknek a száma ehhez
 * az albumhoz tartozik, nem kiadáshoz kötött, még nincs YouTube
 * Music-azonosítója, és a videó tényleg a forrásé; a többi kihagyott. A tranzakcióban közben
 * kitöltött szám is kihagyottnak számít.
 */
async function applyYoutubeTrackIds(
	request: YoutubeAlbumApplyRequest,
	deps: YoutubeLookupDeps
): Promise<YoutubeAlbumApplyResponse> {
	const source = request.source;
	const [tracks, inSource] = await Promise.all([
		deps.tracks.ofAlbum(request.albumUid),
		source.kind === 'playlist'
			? playableOfPlaylist(source.playlistId, deps)
			: videosOfTopicAlbum(source, request.pairs, deps),
	]);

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
			!track.youtubeMusicVideoId &&
			inSource.has(pair.youtubeMusicVideoId)
		);
	});
	const written = accepted.length > 0 ? await deps.writer.write(accepted) : 0;

	return { written, skipped: request.pairs.length - written };
}

/** A lista játszható videói; üres vagy eltűnt lista `not-found`. */
async function playableOfPlaylist(
	playlistId: string,
	deps: YoutubeLookupDeps
): Promise<Set<string>> {
	const items = await deps.youtube.playlistItems(playlistId);
	// Csak a játszható videó írható: a törölt/privát elem nem számít.
	const playable = new Set(
		items
			.filter((item) => item.playable && item.videoId)
			.map((item) => item.videoId as string)
	);

	if (playable.size === 0) {
		throw new YoutubePlaylistNotFound('A YouTube-lista üres vagy eltűnt.');
	}

	return playable;
}

/**
 * A párok videói közül azok, amelyek a csatorna ezen album sorához tartoznak
 * (`videos.list`, 1 egység 50 azonosítónként).
 */
async function videosOfTopicAlbum(
	source: { channelId: string; album: string },
	pairs: YoutubeSongWrite[],
	deps: YoutubeLookupDeps
): Promise<Set<string>> {
	const ids = [...new Set(pairs.map((pair) => pair.youtubeMusicVideoId))];
	const details = await deps.youtube.trackDetails(ids);

	return new Set(
		topicTracksOf(details, source.channelId)
			.filter((track) => sameAlbumLine(track.album, source.album))
			.map((track) => track.videoId)
	);
}

async function searchYoutubeVideos(
	request: YoutubeVideoSearchRequest,
	deps: YoutubeLookupDeps
): Promise<YoutubeVideoSearchResponse> {
	const query = [request.artist, request.album, request.track]
		.filter(Boolean)
		.join(' ');
	const videos = await deps.youtube.searchVideos(query);

	return { videos: rankVideoResults(videos, request).slice(0, MAX_VIDEOS) };
}
