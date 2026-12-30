/**
 * Az album YouTube Music-listája (`OLAK5uy_…`) a YouTube Music saját
 * keresőjéből (InnerTube, `music.youtube.com/youtubei/v1/search`).
 *
 * A hivatalos Data API ilyen listát nem ad vissza (#146, ADR-007), a YouTube
 * Music felülete viszont ugyanebből a keresőből veszi az album linkjét. Az
 * albumszűrős keresés minden találata hordozza a saját listáját (a Play gomb
 * `watchPlaylistEndpoint`-ja), ezért egy hívás elég. A kulcs nem kell, a
 * napi kvótából nem fogy.
 *
 * Nem dokumentált felület: ha a YouTube megváltoztatja, a keresés `null`-t
 * ad, és a mező üres marad. Csak az egyértelmű találatot adja vissza: azonos
 * cím, azonos előadó, és a legerősebb fajtából (album > EP > kislemez)
 * pontosan egy.
 *
 * A `fetch` kívülről jön, hogy hálózat nélkül tesztelhető legyen.
 */

import { normalizeTitle, stripEdition } from './spotify-match';

const SEARCH_URL =
	'https://music.youtube.com/youtubei/v1/search?prettyPrint=false';
/** A YouTube Music keresőjének „Albumok” szűrője. */
const ALBUMS_FILTER = 'EgWKAQIYAWoKEAkQAxAEEAoQBQ%3D%3D';
const CLIENT = {
	clientName: 'WEB_REMIX',
	clientVersion: '1.20241211.01.00',
	hl: 'en',
	gl: 'US',
};
const PLAYLIST_ID = /^OLAK5uy_[A-Za-z0-9_-]+$/;

export interface YoutubeMusicResponse {
	ok: boolean;
	status: number;
	json(): Promise<unknown>;
}

export type YoutubeMusicFetch = (
	url: string,
	init: { method: 'POST'; headers: Record<string, string>; body: string }
) => Promise<YoutubeMusicResponse>;

/** Egy albumtalálat, ahogy a kereső adja. */
export interface YoutubeMusicAlbumResult {
	title: string;
	/** „Album”, „EP”, „Single”. */
	kind: string;
	artist: string;
	playlistId: string | null;
}

type Json = Record<string, unknown>;

const isObject = (value: unknown): value is Json =>
	typeof value === 'object' && value !== null;

function* renderers(value: unknown): Generator<Json> {
	if (Array.isArray(value)) {
		for (const item of value) yield* renderers(item);
	} else if (isObject(value)) {
		const renderer = value['musicResponsiveListItemRenderer'];

		if (isObject(renderer)) yield renderer;
		for (const item of Object.values(value)) yield* renderers(item);
	}
}

function runsText(column: unknown): string[] {
	const runs = isObject(column)
		? ((
				(column['musicResponsiveListItemFlexColumnRenderer'] as Json)?.[
					'text'
				] as Json
			)?.['runs'] as { text?: unknown }[] | undefined)
		: undefined;

	return (runs ?? []).map((run) => String(run.text ?? ''));
}

function firstPlaylistId(value: unknown): string | null {
	if (Array.isArray(value)) {
		for (const item of value) {
			const found = firstPlaylistId(item);
			if (found) return found;
		}
	} else if (isObject(value)) {
		const id = value['playlistId'];

		if (typeof id === 'string' && PLAYLIST_ID.test(id)) return id;
		for (const item of Object.values(value)) {
			const found = firstPlaylistId(item);
			if (found) return found;
		}
	}

	return null;
}

/** A keresés válaszának albumtalálatai. */
export function albumResultsOf(body: unknown): YoutubeMusicAlbumResult[] {
	const results: YoutubeMusicAlbumResult[] = [];

	for (const renderer of renderers(body)) {
		const columns = (renderer['flexColumns'] as unknown[]) ?? [];
		const title = runsText(columns[0]).join('').trim();
		// „Album • Xentrix • 2026”: a fajta, az előadó(k), az év.
		const parts = runsText(columns[1])
			.join('')
			.split('•')
			.map((part) => part.trim());

		if (!title || parts.length < 2) continue;

		results.push({
			title,
			kind: parts[0],
			artist: parts[1],
			playlistId: firstPlaylistId(renderer['overlay']),
		});
	}

	return results;
}

const KIND_RANK: Record<string, number> = { album: 3, ep: 2, single: 1 };

/**
 * Az album listája a találatok közül, vagy `null`, ha nincs egyértelmű.
 * Előbb a pontos cím számít; kiadás-toldalék nélkül csak akkor, ha pontos
 * nincs.
 */
export function pickAlbumPlaylist(
	results: readonly YoutubeMusicAlbumResult[],
	album: { artist: string; name: string }
): string | null {
	const artist = normalizeTitle(album.artist);
	const byArtist = results.filter(
		(result) =>
			result.playlistId &&
			(KIND_RANK[result.kind.toLowerCase()] ?? 0) > 0 &&
			normalizeTitle(result.artist) === artist
	);
	const exact = byArtist.filter(
		(result) => normalizeTitle(result.title) === normalizeTitle(album.name)
	);
	const pool = exact.length
		? exact
		: byArtist.filter(
				(result) =>
					normalizeTitle(stripEdition(result.title)) ===
					normalizeTitle(stripEdition(album.name))
			);

	if (!pool.length) return null;

	const rank = (result: YoutubeMusicAlbumResult) =>
		KIND_RANK[result.kind.toLowerCase()] ?? 0;
	const best = Math.max(...pool.map(rank));
	const top = [
		...new Set(
			pool
				.filter((result) => rank(result) === best)
				.map((result) => result.playlistId)
		),
	];

	return top.length === 1 ? top[0] : null;
}

export function createYoutubeMusicAlbums(fetch: YoutubeMusicFetch) {
	return {
		/** Az album YouTube Music-listája, vagy `null`, ha nincs egyértelmű. */
		async albumPlaylist(
			artist: string,
			name: string
		): Promise<string | null> {
			const response = await fetch(SEARCH_URL, {
				method: 'POST',
				headers: {
					'Content-Type': 'application/json',
					Origin: 'https://music.youtube.com',
					Referer: 'https://music.youtube.com/',
				},
				body: JSON.stringify({
					context: { client: CLIENT },
					query: `${artist} ${name}`,
					params: ALBUMS_FILTER,
				}),
			});

			if (!response.ok) return null;

			return pickAlbumPlaylist(albumResultsOf(await response.json()), {
				artist,
				name,
			});
		},
	};
}
