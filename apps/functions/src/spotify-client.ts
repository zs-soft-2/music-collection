/**
 * A Spotify Web API-ból az a kevés, ami az azonosítók párosításához kell
 * (#122): albumkeresés és egy album számlistája, alkalmazás-szintű
 * (Client Credentials) hitelesítéssel — felhasználó nem kell hozzá.
 *
 * A `fetch` és a várakozás kívülről jön, hogy a hitelesítés megújítása és a
 * 429-es válasz utáni újrapróbálás hálózat és valódi várakozás nélkül
 * tesztelhető legyen.
 *
 * A fájl szándékosan nem importál semmit, és csak törölhető
 * TypeScript-szintaxist használ: a `tools/sync/backfill-spotify-ids.mjs` a
 * Node típus-eltávolításával közvetlenül ezt a forrást tölti be.
 */

const TOKEN_URL = 'https://accounts.spotify.com/api/token';
const API = 'https://api.spotify.com/v1';

/** A keresés ennyi találatot ad legfeljebb (2026 februárja óta 10 a felső határ). */
const SEARCH_LIMIT = 10;
/** Ennyiszer próbálunk újra egy kérést, mielőtt feladjuk. */
const MAX_ATTEMPTS = 5;
/** Ennyit várunk, ha a 429-es válasz nem mondja meg, mennyit kell. */
const DEFAULT_RETRY_SEC = 2;
/** Ennél hosszabb várakozást nem ülünk ki: az már elfogyott napi keret. */
const MAX_RETRY_SEC = 120;
/** Ennyivel a lejárat előtt már új tokent kérünk. */
const TOKEN_MARGIN_MS = 60_000;

/** A `fetch` válaszából amennyit használunk. */
export interface SpotifyResponse {
	status: number;
	ok: boolean;
	headers: { get(name: string): string | null };
	json(): Promise<unknown>;
}

export type SpotifyFetch = (
	url: string,
	init?: {
		method?: string;
		headers?: Record<string, string>;
		body?: string;
	}
) => Promise<SpotifyResponse>;

export interface SpotifyClientOptions {
	/** Alkalmazás-szintű hitelesítés (a backfill szkript): kulcspárból kér tokent. */
	clientId?: string;
	clientSecret?: string;
	/** A felhasználó saját, már érvényes tokenje: azzal megy minden hívás. */
	accessToken?: string;
	fetch: SpotifyFetch;
	/** Várakozás ezredmásodpercben; tesztben azonnal visszatér. */
	sleep: (ms: number) => Promise<void>;
	/** Az idő ezredmásodpercben; tesztben léptethető. */
	now?: () => number;
}

export interface SpotifyAlbumResult {
	id: string;
	name: string;
	artists: string[];
	releaseDate: string | null;
	albumType: string | null;
	totalTracks: number | null;
}

export interface SpotifyTrackResult {
	id: string;
	name: string;
	discNumber: number;
	trackNumber: number;
	durationMs: number | null;
}

export class SpotifyRequestError extends Error {
	public readonly status: number;

	public constructor(status: number, detail?: string) {
		super(detail ?? `A Spotify-kérés nem sikerült (${status}).`);
		this.name = 'SpotifyRequestError';
		this.status = status;
	}
}

interface ApiAlbum {
	id: string;
	name: string;
	artists?: { name: string }[];
	release_date?: string | null;
	album_type?: string | null;
	total_tracks?: number | null;
}

interface ApiTrack {
	id: string;
	name: string;
	disc_number?: number;
	track_number?: number;
	duration_ms?: number | null;
}

/** A keresőkifejezésbe kerülő név: az idézőjel lezárná a mezőszűrőt. */
const term = (value: string) => value.replace(/["“”]/g, ' ').trim();

export function createSpotifyClient(options: SpotifyClientOptions) {
	const { clientId, clientSecret, fetch, sleep } = options;
	const now = options.now ?? (() => Date.now());
	let token: { value: string; expiresAt: number } | null = null;

	async function accessToken(): Promise<string> {
		if (options.accessToken) {
			return options.accessToken;
		}

		if (token && token.expiresAt - TOKEN_MARGIN_MS > now()) {
			return token.value;
		}

		const response = await fetch(TOKEN_URL, {
			method: 'POST',
			headers: {
				Authorization: `Basic ${btoa(`${clientId}:${clientSecret}`)}`,
				'Content-Type': 'application/x-www-form-urlencoded',
			},
			body: 'grant_type=client_credentials',
		});

		if (!response.ok) {
			throw new SpotifyRequestError(
				response.status,
				`A Spotify nem adott tokent (${response.status}): a Client ID vagy a Client Secret hibás.`
			);
		}

		const body = (await response.json()) as {
			access_token: string;
			expires_in: number;
		};

		token = {
			value: body.access_token,
			expiresAt: now() + body.expires_in * 1000,
		};

		return token.value;
	}

	async function get<T>(url: string): Promise<T> {
		for (let attempt = 1; ; attempt++) {
			const response = await fetch(url, {
				headers: { Authorization: `Bearer ${await accessToken()}` },
			});

			if (response.ok) {
				return (await response.json()) as T;
			}

			const last = attempt >= MAX_ATTEMPTS;

			if (response.status === 429 && !last) {
				const header = Number(response.headers.get('Retry-After'));
				const seconds =
					Number.isFinite(header) && header > 0
						? header
						: DEFAULT_RETRY_SEC;

				if (seconds > MAX_RETRY_SEC) {
					throw new SpotifyRequestError(
						429,
						`A Spotify-keret elfogyott: ${Math.ceil(seconds / 60)} perc múlva lehet újra próbálni.`
					);
				}

				await sleep(seconds * 1000);
				continue;
			}

			// Lejárt token: egyszer újat kérünk.
			if (
				response.status === 401 &&
				attempt === 1 &&
				!options.accessToken
			) {
				token = null;
				continue;
			}

			if (response.status >= 500 && !last) {
				await sleep(1000 * attempt);
				continue;
			}

			const detail = await response
				.json()
				.then(
					(body) =>
						(body as { error?: { message?: string } })?.error
							?.message
				)
				.catch(() => undefined);

			throw new SpotifyRequestError(response.status, detail);
		}
	}

	async function search(query: string): Promise<SpotifyAlbumResult[]> {
		const result = await get<{ albums?: { items?: (ApiAlbum | null)[] } }>(
			`${API}/search?type=album&limit=${SEARCH_LIMIT}&q=${encodeURIComponent(query)}`
		);

		return (result.albums?.items ?? [])
			.filter((album): album is ApiAlbum => !!album?.id)
			.map((album) => ({
				id: album.id,
				name: album.name,
				artists: (album.artists ?? []).map((artist) => artist.name),
				releaseDate: album.release_date ?? null,
				albumType: album.album_type ?? null,
				totalTracks: album.total_tracks ?? null,
			}));
	}

	return {
		/**
		 * Az előadó adott című albumai. Először mezőre szűrve; ha úgy nincs
		 * találat (a Spotify másképp írja a nevet), szabad szöveggel.
		 */
		async searchAlbums(
			artist: string,
			album: string
		): Promise<SpotifyAlbumResult[]> {
			const strict = await search(
				`album:"${term(album)}" artist:"${term(artist)}"`
			);

			return strict.length
				? strict
				: search(`${term(artist)} ${term(album)}`);
		},

		/** Az album összes száma, lapozva. */
		async albumTracks(albumId: string): Promise<SpotifyTrackResult[]> {
			const tracks: SpotifyTrackResult[] = [];
			let url: string | null =
				`${API}/albums/${encodeURIComponent(albumId)}/tracks?limit=50`;

			while (url) {
				const page: { items?: ApiTrack[]; next?: string | null } =
					await get(url);

				tracks.push(
					...(page.items ?? []).map((track) => ({
						id: track.id,
						name: track.name,
						discNumber: track.disc_number ?? 1,
						trackNumber: track.track_number ?? 0,
						durationMs: track.duration_ms ?? null,
					}))
				);
				url = page.next ?? null;
			}

			return tracks;
		},
	};
}
