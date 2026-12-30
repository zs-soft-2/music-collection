/**
 * A YouTube Data API v3-ból az, ami a YouTube-kereséshez kell (#138):
 * YouTube Music-albumok (`OLAK5uy_…` lejátszási listák) keresése, egy lista
 * elemei a hosszukkal, és nyilvános videók keresése.
 *
 * Az album YouTube Music-számai az előadó Topic-csatornájából jönnek
 * (ADR-007, #146): a csatorna keresése, a csatornán belül az album címe, és a
 * talált videók részletei (a leírásuk mondja meg, melyik albumé).
 *
 * A kulcs a `key=` paraméterben megy, és soha nem kerül hibaüzenetbe: a
 * `YoutubeRequestError` csak a státuszt és a YouTube hibaokát (`reason`) viszi.
 * A `fetch` kívülről jön, hogy hálózat nélkül tesztelhető legyen.
 */

import { normalizeTitle } from './spotify-match';

const API = 'https://www.googleapis.com/youtube/v3';

/** A `search.list` ennyi találatot kér (100 egység hívásonként, a darabszámtól függetlenül). */
const SEARCH_LIMIT = 10;
/** A `playlistItems.list` és a `videos.list` ennyit ad egy hívásban. */
const PAGE_SIZE = 50;
/** Ennél több lapot nem olvasunk egy listából (2500 elem): védőkorlát a végtelen lapozás ellen. */
const MAX_PAGES = 50;
/** A csatornakeresés ennyi találatot kér. */
const CHANNEL_SEARCH_LIMIT = 5;
/** Ennyi azonos nevű Topic-csatornát olvasunk (egy előadónak lehet kettő is, research R4). */
const MAX_TOPIC_CHANNELS = 2;
/** A YouTube Music-albumok listáinak előtagja. */
const ALBUM_PLAYLIST_PREFIX = 'OLAK5uy_';

/** A `fetch` válaszából amennyit használunk. */
export interface YoutubeResponse {
	status: number;
	ok: boolean;
	json(): Promise<unknown>;
}

export type YoutubeFetch = (url: string) => Promise<YoutubeResponse>;

export interface YoutubeClientOptions {
	apiKey: string;
	fetch: YoutubeFetch;
}

export interface YoutubePlaylist {
	id: string;
	title: string;
	channel: string;
	thumbnailUrl: string | null;
	itemCount: number | null;
}

export interface YoutubePlaylistItem {
	/** `null` egy azonosító nélküli (törölt) elemnél. */
	videoId: string | null;
	title: string;
	/** 0-tól számolt helye a listában. */
	position: number;
	durationMs: number | null;
	/**
	 * Hamis a törölt vagy privát elemnél: annak is lehet videoId-ja, de a
	 * `videos.list` nem adja vissza. A helyén marad, hogy a pozíciók igazak
	 * legyenek.
	 */
	playable: boolean;
}

export interface YoutubeVideo {
	id: string;
	title: string;
	channel: string;
	thumbnailUrl: string | null;
	durationSec: number | null;
	year: number | null;
}

/** Az előadó YouTube Music-csatornája (`<előadó> - Topic`). */
export interface TopicChannel {
	id: string;
	title: string;
}

/** A Topic-csatornán belüli keresés egy lapja. */
export interface TopicTrackPage {
	ids: string[];
	nextPageToken: string | null;
}

/** Egy videó részletei, amennyi a Topic-számhoz kell. */
export interface TopicVideoDetails {
	videoId: string;
	/** A `videos.list` címe: a keresés címében HTML-entitások vannak (`&#39;`). */
	title: string;
	description: string;
	channelId: string;
	channel: string;
	thumbnailUrl: string | null;
	durationMs: number | null;
	embeddable: boolean;
}

export class YoutubeRequestError extends Error {
	public readonly status: number;
	/** A YouTube hibaoka (`error.errors[0].reason`), pl. `quotaExceeded`. */
	public readonly reason: string | null;

	public constructor(status: number, reason: string | null) {
		super(
			`A YouTube-kérés nem sikerült (${status}${reason ? `, ${reason}` : ''}).`
		);
		this.name = 'YoutubeRequestError';
		this.status = status;
		this.reason = reason;
	}
}

interface Thumbnails {
	default?: { url?: string };
	medium?: { url?: string };
	high?: { url?: string };
}

interface Snippet {
	title?: string;
	description?: string;
	channelId?: string;
	channelTitle?: string;
	publishedAt?: string;
	thumbnails?: Thumbnails;
}

/** ISO 8601 időtartam (`PT4M13S`, `P1DT2H`) másodpercben; olvashatatlanra `null`. */
export function parseIsoDuration(
	value: string | null | undefined
): number | null {
	const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(
		value ?? ''
	);

	if (!match || value === 'P' || value === 'PT') {
		return null;
	}

	const [, days, hours, minutes, seconds] = match.map((part) =>
		part === undefined ? 0 : Number(part)
	);

	return ((days * 24 + hours) * 60 + minutes) * 60 + seconds;
}

const thumbnailOf = (thumbnails: Thumbnails | undefined): string | null =>
	thumbnails?.medium?.url ??
	thumbnails?.high?.url ??
	thumbnails?.default?.url ??
	null;

const yearOf = (publishedAt: string | undefined): number | null => {
	const year = Number(publishedAt?.slice(0, 4));

	return Number.isInteger(year) && year > 1900 ? year : null;
};

function chunks<T>(items: T[], size: number): T[][] {
	const result: T[][] = [];

	for (let i = 0; i < items.length; i += size) {
		result.push(items.slice(i, i + size));
	}

	return result;
}

export function createYoutubeClient(options: YoutubeClientOptions) {
	const { apiKey, fetch } = options;

	async function get<T>(
		endpoint: string,
		params: Record<string, string | number | null | undefined>
	): Promise<T> {
		const query = new URLSearchParams();

		for (const [name, value] of Object.entries(params)) {
			if (value !== null && value !== undefined && value !== '') {
				query.set(name, String(value));
			}
		}
		query.set('key', apiKey);

		const response = await fetch(`${API}/${endpoint}?${query.toString()}`);

		if (response.ok) {
			return (await response.json()) as T;
		}

		const reason = await response
			.json()
			.then(
				(body) =>
					(body as { error?: { errors?: { reason?: string }[] } })
						?.error?.errors?.[0]?.reason ?? null
			)
			.catch(() => null);

		throw new YoutubeRequestError(response.status, reason);
	}

	/**
	 * A videók hossza másodpercben (és a `snippet`, ha kérik), legfeljebb
	 * 50-esével. Az `id` mellé nem megy `maxResults`: a YouTube nem támogatja,
	 * a méretet a csomagolás adja.
	 */
	async function videoDetails(
		ids: string[],
		part: string
	): Promise<Map<string, { snippet?: Snippet; durationSec: number | null }>> {
		const details = new Map<
			string,
			{ snippet?: Snippet; durationSec: number | null }
		>();

		for (const batch of chunks(ids, PAGE_SIZE)) {
			const result = await get<{
				items?: {
					id: string;
					snippet?: Snippet;
					contentDetails?: { duration?: string };
				}[];
			}>('videos', { part, id: batch.join(',') });

			for (const video of result.items ?? []) {
				details.set(video.id, {
					snippet: video.snippet,
					durationSec: parseIsoDuration(
						video.contentDetails?.duration
					),
				});
			}
		}

		return details;
	}

	return {
		/** YouTube Music-albumok (csak `OLAK5uy_…` listák), az elemszámukkal. */
		async searchPlaylists(query: string): Promise<YoutubePlaylist[]> {
			const result = await get<{
				items?: { id?: { playlistId?: string }; snippet?: Snippet }[];
			}>('search', {
				part: 'snippet',
				type: 'playlist',
				maxResults: SEARCH_LIMIT,
				q: query,
			});

			const playlists = (result.items ?? [])
				.filter((item) =>
					item.id?.playlistId?.startsWith(ALBUM_PLAYLIST_PREFIX)
				)
				.map((item) => ({
					id: item.id?.playlistId as string,
					title: item.snippet?.title ?? '',
					channel: item.snippet?.channelTitle ?? '',
					thumbnailUrl: thumbnailOf(item.snippet?.thumbnails),
					itemCount: null as number | null,
				}));

			if (!playlists.length) {
				return [];
			}

			const counts = await get<{
				items?: {
					id: string;
					contentDetails?: { itemCount?: number };
				}[];
			}>('playlists', {
				part: 'contentDetails',
				id: playlists.map((playlist) => playlist.id).join(','),
			});
			const countOf = new Map(
				(counts.items ?? []).map((item) => [
					item.id,
					item.contentDetails?.itemCount ?? null,
				])
			);

			return playlists.map((playlist) => ({
				...playlist,
				itemCount: countOf.get(playlist.id) ?? null,
			}));
		},

		/**
		 * A lista összes eleme lapozva, a videók hosszával. A törölt/privát elem
		 * is a helyén marad, `playable: false`-szal.
		 */
		async playlistItems(
			playlistId: string
		): Promise<YoutubePlaylistItem[]> {
			const items: Omit<
				YoutubePlaylistItem,
				'durationMs' | 'playable'
			>[] = [];
			let pageToken: string | null = null;

			for (let page = 0; page < MAX_PAGES; page++) {
				const result: {
					items?: {
						snippet?: {
							title?: string;
							position?: number;
							resourceId?: { videoId?: string };
						};
					}[];
					nextPageToken?: string;
				} = await get('playlistItems', {
					part: 'snippet',
					playlistId,
					maxResults: PAGE_SIZE,
					pageToken,
				});

				for (const item of result.items ?? []) {
					items.push({
						videoId: item.snippet?.resourceId?.videoId || null,
						title: item.snippet?.title ?? '',
						position: item.snippet?.position ?? items.length,
					});
				}

				pageToken = result.nextPageToken ?? null;

				if (!pageToken) {
					break;
				}
			}

			const details = await videoDetails(
				items
					.map((item) => item.videoId)
					.filter((id): id is string => !!id),
				'contentDetails'
			);

			// A törölt vagy privát elemnek is lehet videoId-ja, de a videos.list
			// nem adja vissza: nem játszható, de a helyén marad, hogy a pozíció
			// szerinti párosítás a lista valódi hosszát lássa.
			return [...items]
				.sort((a, b) => a.position - b.position)
				.map((item) => {
					const detail = item.videoId
						? details.get(item.videoId)
						: undefined;
					const seconds = detail?.durationSec ?? null;

					return {
						...item,
						durationMs: seconds === null ? null : seconds * 1000,
						playable: !!detail,
					};
				});
		},

		/**
		 * Az előadó Topic-csatornái: a találatok közül azok, amelyeknek a neve
		 * normalizálva pontosan `<előadó> - Topic`, legfeljebb kettő, a YouTube
		 * sorrendjében (100 egység).
		 */
		async topicChannels(artist: string): Promise<TopicChannel[]> {
			const wanted = normalizeTitle(`${artist} - Topic`);
			const result = await get<{
				items?: { id?: { channelId?: string }; snippet?: Snippet }[];
			}>('search', {
				part: 'snippet',
				type: 'channel',
				maxResults: CHANNEL_SEARCH_LIMIT,
				q: `${artist} - Topic`,
			});

			return (result.items ?? [])
				.filter(
					(item) =>
						!!item.id?.channelId &&
						!!wanted &&
						normalizeTitle(item.snippet?.title) === wanted
				)
				.slice(0, MAX_TOPIC_CHANNELS)
				.map((item) => ({
					id: item.id?.channelId as string,
					title: item.snippet?.title ?? '',
				}));
		},

		/** A csatorna videói az album címére, egy lap (legfeljebb 50, 100 egység). */
		async searchTopicTracks(
			channelId: string,
			album: string,
			pageToken: string | null = null
		): Promise<TopicTrackPage> {
			const result = await get<{
				items?: { id?: { videoId?: string } }[];
				nextPageToken?: string;
			}>('search', {
				part: 'snippet',
				type: 'video',
				channelId,
				maxResults: PAGE_SIZE,
				q: album,
				pageToken,
			});

			return {
				ids: (result.items ?? [])
					.map((item) => item.id?.videoId)
					.filter((id): id is string => !!id),
				nextPageToken: result.nextPageToken ?? null,
			};
		},

		/** A videók részletei 50-esével (1 egység hívásonként), a kért sorrendben. */
		async trackDetails(ids: string[]): Promise<TopicVideoDetails[]> {
			const details: TopicVideoDetails[] = [];

			for (const batch of chunks(ids, PAGE_SIZE)) {
				const result = await get<{
					items?: {
						id: string;
						snippet?: Snippet;
						contentDetails?: { duration?: string };
						status?: { embeddable?: boolean };
					}[];
				}>('videos', {
					part: 'snippet,contentDetails,status',
					id: batch.join(','),
				});

				for (const video of result.items ?? []) {
					const seconds = parseIsoDuration(
						video.contentDetails?.duration
					);

					details.push({
						videoId: video.id,
						title: video.snippet?.title ?? '',
						description: video.snippet?.description ?? '',
						channelId: video.snippet?.channelId ?? '',
						channel: video.snippet?.channelTitle ?? '',
						thumbnailUrl: thumbnailOf(video.snippet?.thumbnails),
						durationMs: seconds === null ? null : seconds * 1000,
						embeddable: video.status?.embeddable === true,
					});
				}
			}

			return details;
		},

		/** Nyilvános videók a keresés sorrendjében, hosszal és évvel. */
		async searchVideos(query: string): Promise<YoutubeVideo[]> {
			const result = await get<{
				items?: { id?: { videoId?: string } }[];
			}>('search', {
				part: 'snippet',
				type: 'video',
				// A lejátszó beágyazva játszik: csak beágyazható videót ajánlunk fel.
				videoEmbeddable: 'true',
				maxResults: SEARCH_LIMIT,
				q: query,
			});
			const ids = (result.items ?? [])
				.map((item) => item.id?.videoId)
				.filter((id): id is string => !!id)
				.slice(0, SEARCH_LIMIT);

			if (!ids.length) {
				return [];
			}

			const details = await videoDetails(ids, 'snippet,contentDetails');

			return ids
				.filter((id) => details.has(id))
				.map((id) => {
					const detail = details.get(id);
					const snippet = detail?.snippet;

					return {
						id,
						title: snippet?.title ?? '',
						channel: snippet?.channelTitle ?? '',
						thumbnailUrl: thumbnailOf(snippet?.thumbnails),
						durationSec: detail?.durationSec ?? null,
						year: yearOf(snippet?.publishedAt),
					};
				});
		},
	};
}

export type YoutubeClient = ReturnType<typeof createYoutubeClient>;
