/**
 * Az album űrlap Spotify-párosítása (#131): a `spotifyAlbum` callable tiszta
 * magja. Nem importál Firebase-t: a hívó jogosultság-ellenőrzése, a Spotify
 * kliens, a számok olvasása és az írás kívülről jön (`SpotifyAlbumDeps`),
 * így mindez valódi hálózat és adatbázis nélkül tesztelhető.
 *
 * Két fajta kérés van, egy callable-ben, mert minden új function 0,5 vCPU-t
 * eszik a régió 20 vCPU-s kvótájából (lásd `discogsLookup`):
 * - `match`: megkeresi az albumot a Spotify-on, a közelítő jelölteket sorba
 *   rendezi, és (mentett albumnál) párosítja a számokat. Soha nem ír.
 * - `apply`: a megerősített számpárok azonosítóját írja a `track`
 *   dokumentumokba, de csak azt, ami a Spotify számlistájában tényleg ott van.
 *
 * A kliens (`libs/api`, `spotify-album.ts`) ugyanezeket az alakokat tükrözi: a
 * functions app külön npm projekt, a libs-ből nem importálhat, ezért a két
 * másolatot együtt kell tartani.
 */

import { SpotifyRequestError } from './spotify-client';
import type { SpotifyAlbumResult, SpotifyTrackResult } from './spotify-client';
import {
	UNSURE_SCORE,
	matchAlbum,
	matchTracks,
	scoreAlbumCandidate,
} from './spotify-match';
import type { AlbumToMatch } from './spotify-match';

/** Az a jogosultság, amelyik az album szerkesztőjét megilleti (az ADMIN is átmegy). */
export const SPOTIFY_ALBUM_PERMISSION = 'updateAlbumEntity';

/** Ennyi közelítő jelöltet adunk vissza legfeljebb. */
export const MAX_SUGGESTIONS = 5;

/** Egy `apply` ennyi számot írhat legfeljebb. */
const MAX_PAIRS = 500;

/** A Spotify azonosítója: base62, az URL-be kerül, ezért szigorúan ellenőrzött. */
const SPOTIFY_ID = /^[A-Za-z0-9]{10,40}$/;

export interface SpotifySongWrite {
	trackUid: string;
	spotifyTrackId: string;
}

/**
 * A felhasználó saját Spotify-appjának kulcsai: minden hívás magával hozza,
 * a szerver sehol nem tárolja és nem naplózza.
 */
export interface SpotifyCredentials {
	clientId: string;
	clientSecret: string;
}

export interface SpotifyMatchRequest {
	kind: 'match';
	credentials: SpotifyCredentials;
	artist: string;
	name: string;
	year: number | null;
	/** Megvan, ha az album már el van mentve: ekkor a számok is párosulnak. */
	albumUid: string | null;
	/** Megvan, ha az admin már választott egy jelöltet: a keresés kimarad. */
	spotifyAlbumId: string | null;
}

export interface SpotifyApplyRequest {
	kind: 'apply';
	credentials: SpotifyCredentials;
	albumUid: string;
	spotifyAlbumId: string;
	pairs: SpotifySongWrite[];
}

export type SpotifyAlbumRequest = SpotifyMatchRequest | SpotifyApplyRequest;

/** Egy jelölt az űrlap listájához. */
export interface SpotifyAlbumSuggestion {
	id: string;
	name: string;
	artists: string[];
	releaseDate: string | null;
	url: string;
	score: number;
}

/** A mi számunk és a hozzá talált Spotify-szám egy sorban. */
export interface SpotifySongPair {
	trackUid: string;
	index: number;
	name: string;
	existingId: string | null;
	spotifyTrack: { id: string; name: string } | null;
	/** Hamis, ha a számnak már van azonosítója, vagy nem találtunk párt. */
	selectable: boolean;
}

export type SpotifyMatchStatus = 'matched' | 'unsure' | 'none';

export interface SpotifyMatchResponse {
	status: SpotifyMatchStatus;
	/** Megvan egyértelmű találatnál, vagy ha a kérés hozta. */
	spotifyAlbumId: string | null;
	/** Közelítő jelöltek, a legjobb elöl; egyértelmű találatnál üres. */
	candidates: SpotifyAlbumSuggestion[];
	/** Null, ha nincs album-uid vagy nincs album-azonosító. */
	songs: SpotifySongPair[] | null;
}

export interface SpotifyApplyResponse {
	written: number;
	skipped: number;
}

/** Egy `track` dokumentum, amennyit a párosításhoz olvasunk belőle. */
export interface TrackRecord {
	uid: string;
	albumUid: string;
	/** Kiadáshoz kötött ráadás-számnál megvan; azt nem párosítjuk. */
	releaseUid: string | null;
	index: number;
	name: string;
	durationSec: number | null;
	spotifyTrackId: string | null;
}

/** A Spotify kliensből amennyit használunk. */
export interface SpotifyAlbumSearch {
	searchAlbums(artist: string, album: string): Promise<SpotifyAlbumResult[]>;
	albumTracks(albumId: string): Promise<SpotifyTrackResult[]>;
}

export interface SpotifyAlbumDeps {
	/** A hívó jogosultságát ellenőrzi; hibával áll meg, ha nincs meg. */
	requireCaller(permission: string): Promise<unknown>;
	/** A Spotify kliens a hívó saját kulcsaival; hálózat csak az első használatkor. */
	spotifyFor(credentials: SpotifyCredentials): SpotifyAlbumSearch;
	tracks: { ofAlbum(albumUid: string): Promise<TrackRecord[]> };
	/** Az azonosítókat írja; visszaadja, hányat írt tényleg. */
	writer: { write(writes: SpotifySongWrite[]): Promise<number> };
}

/** A kérés alakja hibás: a hívónak `invalid-argument`. */
export class InvalidSpotifyRequest extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'InvalidSpotifyRequest';
	}
}

/** Az albumnak nincsenek számai, amikre az írás vonatkozna: `not-found`. */
export class SpotifyAlbumNotFound extends Error {
	public constructor(message: string) {
		super(message);
		this.name = 'SpotifyAlbumNotFound';
	}
}

export type SpotifyErrorCode =
	| 'invalid-argument'
	| 'failed-precondition'
	| 'not-found'
	| 'resource-exhausted'
	| 'unavailable';

/**
 * A hiba, amit a callable a hívónak visszaad. Az üzenet fix szöveg: a
 * Spotify saját hibaüzenete és a kliens azonosítói sosem kerülnek bele.
 */
export function mapSpotifyError(error: unknown): {
	code: SpotifyErrorCode;
	message: string;
} {
	if (error instanceof InvalidSpotifyRequest) {
		return { code: 'invalid-argument', message: error.message };
	}

	if (error instanceof SpotifyAlbumNotFound) {
		return { code: 'not-found', message: error.message };
	}

	if (error instanceof SpotifyRequestError && error.status === 429) {
		return {
			code: 'resource-exhausted',
			message: 'A Spotify szünetet kér, próbáld újra egy pillanat múlva.',
		};
	}

	// A Spotify a hibás Client ID / Secret-et 400-zal vagy 401-gyel utasítja el.
	if (
		error instanceof SpotifyRequestError &&
		(error.status === 400 || error.status === 401)
	) {
		return {
			code: 'failed-precondition',
			message: 'A Spotify nem fogadta el a megadott kulcsokat.',
		};
	}

	return {
		code: 'unavailable',
		message: 'A Spotify most nem érhető el.',
	};
}

/**
 * Olyan várakozás, ami a megadott határnál hosszabb szünetet nem ül ki: a
 * callable-nek időkorlátja van, a gomb nem várhat percekig. A túl hosszú szünet
 * 429-es hibává válik, amit `mapSpotifyError` `resource-exhausted`-re képez.
 */
export function limitedSleep(
	capMs: number,
	sleep: (ms: number) => Promise<void>
): (ms: number) => Promise<void> {
	return (ms) =>
		ms > capMs
			? Promise.reject(
					new SpotifyRequestError(
						429,
						'A Spotify hosszabb szünetet kér, mint amit a hívás kivár.'
					)
				)
			: sleep(ms);
}

function text(value: unknown): string {
	return typeof value === 'string' ? value.trim() : '';
}

/** Spotify-appok kulcsai: hexa/base62 sztringek; ami nem ilyen, az nem kulcs. */
const CREDENTIAL = /^[A-Za-z0-9]{16,64}$/;

function credentialsOf(value: unknown): SpotifyCredentials {
	const record = (
		typeof value === 'object' && value !== null ? value : {}
	) as Record<string, unknown>;
	const clientId = text(record['clientId']);
	const clientSecret = text(record['clientSecret']);

	if (!CREDENTIAL.test(clientId) || !CREDENTIAL.test(clientSecret)) {
		throw new InvalidSpotifyRequest(
			'A Spotify Client ID és Client Secret kötelező.'
		);
	}

	return { clientId, clientSecret };
}

function spotifyId(value: unknown, field: string): string | null {
	const id = text(value);

	if (!id) return null;

	if (!SPOTIFY_ID.test(id)) {
		throw new InvalidSpotifyRequest(`A(z) ${field} nem Spotify-azonosító.`);
	}

	return id;
}

/** A nyers kérés → típusos kérés, vagy `InvalidSpotifyRequest`. */
export function parseSpotifyAlbumRequest(data: unknown): SpotifyAlbumRequest {
	const input = (
		typeof data === 'object' && data !== null ? data : {}
	) as Record<string, unknown>;

	if (input['kind'] === 'match') {
		const artist = text(input['artist']);
		const name = text(input['name']);

		if (!artist || !name) {
			throw new InvalidSpotifyRequest(
				'Az előadó és az album címe kötelező.'
			);
		}

		const year = Number(input['year']);

		return {
			kind: 'match',
			credentials: credentialsOf(input['credentials']),
			artist,
			name,
			year: Number.isFinite(year) && year > 0 ? Math.trunc(year) : null,
			albumUid: text(input['albumUid']) || null,
			spotifyAlbumId: spotifyId(
				input['spotifyAlbumId'],
				'spotifyAlbumId'
			),
		};
	}

	if (input['kind'] === 'apply') {
		const albumUid = text(input['albumUid']);
		const spotifyAlbumId = spotifyId(
			input['spotifyAlbumId'],
			'spotifyAlbumId'
		);
		const rawPairs = Array.isArray(input['pairs']) ? input['pairs'] : [];

		if (!albumUid || !spotifyAlbumId) {
			throw new InvalidSpotifyRequest(
				'Az album és a Spotify-album azonosítója kötelező.'
			);
		}

		if (!rawPairs.length || rawPairs.length > MAX_PAIRS) {
			throw new InvalidSpotifyRequest(
				`A párok száma 1 és ${MAX_PAIRS} között lehet.`
			);
		}

		const pairs = rawPairs.map((pair) => {
			const record = (pair ?? {}) as Record<string, unknown>;
			const trackUid = text(record['trackUid']);
			const spotifyTrackId = spotifyId(
				record['spotifyTrackId'],
				'spotifyTrackId'
			);

			if (!trackUid || !spotifyTrackId) {
				throw new InvalidSpotifyRequest(
					'Minden párnak kell szám- és Spotify-szám-azonosító.'
				);
			}

			return { trackUid, spotifyTrackId };
		});

		return {
			kind: 'apply',
			credentials: credentialsOf(input['credentials']),
			albumUid,
			spotifyAlbumId,
			pairs,
		};
	}

	throw new InvalidSpotifyRequest('Ismeretlen kérés.');
}

/**
 * A kérés kiszolgálása. A jogosultságot mindenek előtt ellenőrzi, a kérést
 * csak utána olvassa.
 */
export async function handleSpotifyAlbum(
	data: unknown,
	deps: SpotifyAlbumDeps
): Promise<SpotifyMatchResponse | SpotifyApplyResponse> {
	await deps.requireCaller(SPOTIFY_ALBUM_PERMISSION);

	const request = parseSpotifyAlbumRequest(data);

	if (request.kind === 'match') {
		return matchSpotifyAlbum(request, deps);
	}

	return applySpotifyTrackIds(request, deps);
}

/** A közelítő találatok: a `UNSURE_SCORE` felettiek, a legjobbtól, legfeljebb `MAX_SUGGESTIONS`. */
export function rankAlbumCandidates(
	album: AlbumToMatch,
	results: SpotifyAlbumResult[]
): SpotifyAlbumSuggestion[] {
	return results
		.map((result) => ({
			result,
			score: scoreAlbumCandidate(album, result),
		}))
		.filter(({ score }) => score >= UNSURE_SCORE)
		.sort((a, b) => b.score - a.score)
		.slice(0, MAX_SUGGESTIONS)
		.map(({ result, score }) => ({
			id: result.id,
			name: result.name,
			artists: result.artists,
			releaseDate: result.releaseDate,
			url: `https://open.spotify.com/album/${result.id}`,
			score,
		}));
}

/**
 * A saját számok és a Spotify számlistája egy-egy sorban. A kiadáshoz kötött
 * ráadásszámot nem párosítjuk; a meglévő azonosítójú vagy pár nélküli sor nem
 * választható.
 */
export function pairSongs(
	tracks: TrackRecord[],
	spotifyTracks: SpotifyTrackResult[]
): SpotifySongPair[] {
	const own = tracks
		.filter((track) => !track.releaseUid)
		.sort((a, b) => a.index - b.index);
	const matches = matchTracks(
		own.map((track) => ({
			uid: track.uid,
			name: track.name,
			index: track.index,
			durationSec: track.durationSec,
			spotifyTrackId: track.spotifyTrackId,
		})),
		spotifyTracks
	);
	const byId = new Map(spotifyTracks.map((track) => [track.id, track]));

	return own.map((track) => {
		const paired = matches[track.uid]
			? byId.get(matches[track.uid])
			: undefined;

		return {
			trackUid: track.uid,
			index: track.index,
			name: track.name,
			existingId: track.spotifyTrackId,
			spotifyTrack: paired ? { id: paired.id, name: paired.name } : null,
			selectable: !track.spotifyTrackId && !!paired,
		};
	});
}

async function songsOf(
	albumUid: string | null,
	spotifyAlbumId: string,
	deps: SpotifyAlbumDeps,
	spotify: SpotifyAlbumSearch
): Promise<SpotifySongPair[] | null> {
	if (!albumUid) return null;

	const [tracks, spotifyTracks] = await Promise.all([
		deps.tracks.ofAlbum(albumUid),
		spotify.albumTracks(spotifyAlbumId),
	]);

	return pairSongs(tracks, spotifyTracks);
}

async function matchSpotifyAlbum(
	request: SpotifyMatchRequest,
	deps: SpotifyAlbumDeps
): Promise<SpotifyMatchResponse> {
	const spotify = deps.spotifyFor(request.credentials);

	// A kérésben hozott azonosítót az ember már kiválasztotta: nincs keresés.
	if (request.spotifyAlbumId) {
		return {
			status: 'matched',
			spotifyAlbumId: request.spotifyAlbumId,
			candidates: [],
			songs: await songsOf(
				request.albumUid,
				request.spotifyAlbumId,
				deps,
				spotify
			),
		};
	}

	const results = await spotify.searchAlbums(request.artist, request.name);
	const album: AlbumToMatch = {
		name: request.name,
		artist: request.artist,
		year: request.year ?? null,
		trackCount: null,
	};
	const match = matchAlbum(album, results);

	if (match.status === 'matched' && match.candidate) {
		return {
			status: 'matched',
			spotifyAlbumId: match.candidate.id,
			candidates: [],
			songs: await songsOf(
				request.albumUid,
				match.candidate.id,
				deps,
				spotify
			),
		};
	}

	const candidates = rankAlbumCandidates(album, results);

	return {
		status: candidates.length > 0 ? 'unsure' : 'none',
		spotifyAlbumId: null,
		candidates,
		songs: null,
	};
}

async function applySpotifyTrackIds(
	request: SpotifyApplyRequest,
	deps: SpotifyAlbumDeps
): Promise<SpotifyApplyResponse> {
	const spotify = deps.spotifyFor(request.credentials);
	const [tracks, spotifyTracks] = await Promise.all([
		deps.tracks.ofAlbum(request.albumUid),
		spotify.albumTracks(request.spotifyAlbumId),
	]);

	if (tracks.length === 0) {
		throw new SpotifyAlbumNotFound('Az albumnak nincsenek számai.');
	}

	const own = new Map(
		tracks
			.filter((track) => track.albumUid === request.albumUid)
			.map((track) => [track.uid, track])
	);
	const onSpotify = new Set(spotifyTracks.map((track) => track.id));
	const accepted = request.pairs.filter((pair) => {
		const track = own.get(pair.trackUid);

		return (
			!!track &&
			!track.releaseUid &&
			!track.spotifyTrackId &&
			onSpotify.has(pair.spotifyTrackId)
		);
	});
	const written = accepted.length > 0 ? await deps.writer.write(accepted) : 0;

	return { written, skipped: request.pairs.length - accepted.length };
}
