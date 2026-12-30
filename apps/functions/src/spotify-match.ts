/**
 * A katalógus albumainak és számainak párosítása a Spotify katalógusához
 * (#122): melyik Spotify-album a mi albumunk, és azon belül melyik szám
 * melyik.
 *
 * Tiszta függvények, hálózat és Firestore nélkül: a Spotify-t a hívó adja
 * (`SpotifyCatalog`), az írást is (`commit`). Így a
 * `tools/sync/backfill-spotify-ids.mjs` és egy későbbi function ugyanazt a
 * döntést hozza, és a döntés tesztelhető.
 *
 * A fájl szándékosan nem importál semmit, és csak törölhető
 * TypeScript-szintaxist használ: a tool szkript a Node típus-eltávolításával
 * közvetlenül ezt a forrást tölti be, fordítás nélkül.
 */

/** Ennyi ponttól írható be a találat kérdés nélkül. */
export const CONFIDENT_SCORE = 0.85;
/** Ennyi ponttól érdemes embernek megmutatni; alatta nem találat. */
export const UNSURE_SCORE = 0.65;

/** Ennyire kell egyeznie a címnek ahhoz, hogy a jelölt egyáltalán szóba jöjjön. */
const MIN_TITLE_SIMILARITY = 0.6;
/** Sorrend szerinti számpárosításnál ennyit térhet el a két hossz. */
const DURATION_TOLERANCE_SEC = 10;

const EDITION_WORDS =
	'remaster(?:ed)?|deluxe|expanded|anniversary|edition|version|bonus|reissue|mono|stereo|live|remix(?:ed)?|demos?|digipak';
const EDITION_GROUP = new RegExp(
	`\\s*[(\\[][^)\\]]*\\b(?:${EDITION_WORDS})\\b[^)\\]]*[)\\]]`,
	'gi'
);
const EDITION_DASH = new RegExp(
	`\\s+[-–—]\\s+[^-–—]*\\b(?:${EDITION_WORDS})\\b[^-–—]*$`,
	'i'
);

/** Kisbetűs, ékezet- és írásjel-mentes alak az összevetéshez. */
export function normalizeTitle(value: string | null | undefined): string {
	return String(value ?? '')
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/&/g, ' and ')
		.replace(/['’`]/g, '')
		.replace(/[^a-z0-9]+/g, ' ')
		.trim()
		.replace(/^the\s+/, '');
}

/**
 * A cím a kiadás-jelölő toldalék nélkül: "Rust in Peace (2004 Remaster)" és
 * "Peace Sells… - Deluxe Edition" ugyanaz a lemez, mint a toldalék nélküli.
 * Csak azt a zárójelet vagy kötőjeles véget veszi le, amelyben kiadásra utaló
 * szó áll — a "For Those About to Rock (We Salute You)" a cím része.
 */
export function stripEdition(value: string | null | undefined): string {
	return String(value ?? '')
		.replace(EDITION_GROUP, '')
		.replace(EDITION_DASH, '')
		.trim();
}

type Variant = 'remaster' | 'deluxe' | 'live' | 'other';

/** Mennyit von le a jelölt pontjából egy változat, ami a mi címünkben nincs. */
const VARIANT_PENALTY: Record<Variant, number> = {
	// Ugyanaz a felvétel, felújítva vagy újrakeverve: szinte mindegy.
	remaster: 0.02,
	// Ugyanaz a lemez, ráadásokkal: jó, de az eredeti jobb.
	deluxe: 0.06,
	// Másik felvétel.
	live: 0.3,
	other: 0.3,
};

const VARIANT_PATTERNS: [Variant, RegExp][] = [
	// A teljes lemez újrakeverése ("2004 Remix") ugyanúgy az a lemez.
	['remaster', /\bremaster(?:ed)?\b|\bremix(?:ed)?\b/i],
	[
		'deluxe',
		/\b(?:deluxe|expanded|anniversary|bonus|reissue|special edition|limited edition|collector'?s edition|legacy edition)\b/i,
	],
	['live', /\blive\b/i],
	[
		'other',
		/\b(?:demos?|instrumentals?|karaoke|commentary|tribute|remixes)\b/i,
	],
];

function variantsOf(title: string): Set<Variant> {
	return new Set(
		VARIANT_PATTERNS.filter(([, pattern]) => pattern.test(title)).map(
			([variant]) => variant
		)
	);
}

/** Két normalizált szöveg közös szavainak aránya (Dice), 0 és 1 között. */
export function similarity(a: string, b: string): number {
	if (a === b) return a ? 1 : 0;

	const left = a.split(' ').filter(Boolean);
	const right = b.split(' ').filter(Boolean);

	if (!left.length || !right.length) return 0;

	const unused = [...right];
	let shared = 0;

	for (const word of left) {
		const at = unused.indexOf(word);

		if (at >= 0) {
			unused.splice(at, 1);
			shared += 1;
		}
	}

	return (2 * shared) / (left.length + right.length);
}

/**
 * Az album megjelenési éve abból, amit a dokumentum `year` mezője tárol.
 *
 * A mező a neve ellenére dátum: az app ezredmásodpercben írja (`getTime()`),
 * egy régi import pedig Timestampként vagy magában az évszámként hagyhatta.
 * Az időzóna miatt egy január 1-jei dátum az előző évre eshet — a pontozás
 * ezért egy év eltérést még majdnem egyezésnek vesz.
 */
export function albumYear(value: unknown): number | null {
	const date =
		value instanceof Date
			? value
			: typeof (value as { toDate?: unknown })?.toDate === 'function'
				? (value as { toDate(): Date }).toDate()
				: null;
	const number = date ? date.getTime() : Number(value);

	if (value === null || value === '' || !Number.isFinite(number)) {
		return null;
	}

	// Négy számjegyig évszám, afölött (és nulla alatt: 1970 előtt) időpont.
	const year =
		!date && number >= 1000 && number <= 9999
			? number
			: new Date(number).getUTCFullYear();

	return Number.isInteger(year) && year >= 1000 && year <= 9999 ? year : null;
}

/** A mi albumunk, amennyit a párosításhoz tudni kell róla. */
export interface AlbumToMatch {
	name: string;
	artist: string;
	/** A megjelenés éve, ha ismert. */
	year: number | null;
	/** Az album saját számainak száma, ha a katalógusban megvan a számlista. */
	trackCount: number | null;
}

/** Egy album a Spotify keresési találatai közül. */
export interface SpotifyAlbumCandidate {
	id: string;
	name: string;
	artists: string[];
	/** "1990", "1990-09" vagy "1990-09-24". */
	releaseDate: string | null;
	/** "album", "single" vagy "compilation". */
	albumType: string | null;
	totalTracks: number | null;
}

export interface AlbumMatch {
	/** `matched`: beírható; `unsure`: ember döntse el; `none`: nincs találat. */
	status: 'matched' | 'unsure' | 'none';
	candidate: SpotifyAlbumCandidate | null;
	score: number;
}

function artistScore(ours: string, theirs: string[]): number {
	const name = normalizeTitle(ours);

	if (!name) return 0;

	const names = theirs.map(normalizeTitle).filter(Boolean);

	if (names.includes(name)) return 1;

	// "Slash" ↔ "Slash feat. Myles Kennedy": egész szavakra, hogy a "Death"
	// ne egyezzen a "Deathrow"-val.
	const within = (inner: string, outer: string) =>
		` ${outer} `.includes(` ${inner} `);

	return names.some((other) => within(name, other) || within(other, name))
		? 0.5
		: 0;
}

function yearOf(releaseDate: string | null): number | null {
	const year = Number(String(releaseDate ?? '').slice(0, 4));

	return Number.isInteger(year) && year > 1000 ? year : null;
}

/**
 * Mennyire a mi albumunk a jelölt, 0 és 1 között. 0, ha a cím vagy az előadó
 * annyira eltér, hogy a többi egyezés (év, számok száma) véletlen.
 */
export function scoreAlbumCandidate(
	album: AlbumToMatch,
	candidate: SpotifyAlbumCandidate
): number {
	const title = similarity(
		normalizeTitle(stripEdition(album.name)),
		normalizeTitle(stripEdition(candidate.name))
	);
	const artist = artistScore(album.artist, candidate.artists);

	if (title < MIN_TITLE_SIMILARITY || !artist) return 0;

	const theirYear = yearOf(candidate.releaseDate);
	const year =
		album.year === null || theirYear === null
			? 0.05
			: album.year === theirYear
				? 0.1
				: Math.abs(album.year - theirYear) === 1
					? 0.07
					: 0;
	const type =
		candidate.albumType === 'album' ? 0.05 : candidate.albumType ? 0 : 0.03;
	const extra =
		album.trackCount === null || candidate.totalTracks === null
			? null
			: candidate.totalTracks - album.trackCount;
	const tracks =
		extra === null
			? 0.02
			: extra === 0
				? 0.05
				: Math.abs(extra) <= 2
					? 0.03
					: extra > 0
						? 0.01
						: 0;

	const ours = variantsOf(album.name);
	const theirs = variantsOf(candidate.name);
	let penalty = 0;

	for (const [variant, cost] of Object.entries(VARIANT_PENALTY) as [
		Variant,
		number,
	][]) {
		// A koncertlemez és a stúdiólemez egyik irányban sem ugyanaz; a
		// remaster és a deluxe csak akkor baj, ha mi az eredetit keressük.
		const differs =
			variant === 'live' || variant === 'other'
				? ours.has(variant) !== theirs.has(variant)
				: theirs.has(variant) && !ours.has(variant);

		if (differs) penalty += cost;
	}

	const score = 0.5 * title + 0.3 * artist + year + type + tracks - penalty;

	return Math.round(Math.min(1, Math.max(0, score)) * 1000) / 1000;
}

/**
 * A legjobb jelölt. Biztos találat (`matched`) csak az lehet, aminek a címe
 * a kiadás-toldalék nélkül pontosan egyezik: a "Keeper of the Seven Keys,
 * Part I" és a "Part II" szavai majdnem ugyanazok, mégis két lemez.
 */
export function matchAlbum(
	album: AlbumToMatch,
	candidates: SpotifyAlbumCandidate[]
): AlbumMatch {
	const ranked = candidates
		.map((candidate) => ({
			candidate,
			score: scoreAlbumCandidate(album, candidate),
		}))
		.sort(
			(a, b) =>
				b.score - a.score ||
				variantsOf(a.candidate.name).size -
					variantsOf(b.candidate.name).size ||
				String(a.candidate.releaseDate ?? '9999').localeCompare(
					String(b.candidate.releaseDate ?? '9999')
				) ||
				a.candidate.id.localeCompare(b.candidate.id)
		);
	const best = ranked[0];

	if (!best || best.score < UNSURE_SCORE) {
		return { status: 'none', candidate: null, score: best?.score ?? 0 };
	}

	const exactTitle =
		normalizeTitle(stripEdition(album.name)) ===
		normalizeTitle(stripEdition(best.candidate.name));

	return {
		status:
			exactTitle && best.score >= CONFIDENT_SCORE ? 'matched' : 'unsure',
		candidate: best.candidate,
		score: best.score,
	};
}

/** A mi számunk, amennyit a párosításhoz tudni kell róla. */
export interface TrackToMatch {
	uid: string;
	name: string;
	/** Lejátszási sorrend, 1-től. */
	index: number;
	durationSec: number | null;
	/** A már beállított azonosító; az ilyen számhoz nem nyúlunk. */
	spotifyTrackId: string | null;
}

/** Egy szám a Spotify-album számlistájából. */
export interface SpotifyTrack {
	id: string;
	name: string;
	discNumber: number;
	trackNumber: number;
	durationMs: number | null;
}

const TRACK_EDITION_GROUP =
	/\s*[([][^)\]]*\b(?:remaster(?:ed)?|mono|stereo|album version|original|\d{4}\s+(?:re)?mix)\b[^)\]]*[)\]]/gi;
const TRACK_EDITION_DASH =
	/\s+[-–—]\s+[^-–—]*\b(?:remaster(?:ed)?|mono|stereo|album version|original|\d{4}\s+(?:re)?mix)\b[^-–—]*$/i;

/** "Holy Wars… The Punishment Due - 2004 Remaster" → "holy wars the punishment due". */
export function normalizeTrackName(value: string | null | undefined): string {
	return normalizeTitle(
		String(value ?? '')
			.replace(TRACK_EDITION_GROUP, '')
			.replace(TRACK_EDITION_DASH, '')
	);
}

/**
 * A mi számunk azonosítója → Spotify-szám azonosítója, azokra a számokra,
 * amelyeknek még nincs.
 *
 * Először név szerint; azonos nevű számoknál (intro, reprise) a sorrendben
 * legközelebbi nyer. Ami így nem talált párt, azt sorrend szerint csak akkor
 * párosítjuk, ha a két számlista ugyanolyan hosszú, és a hossz vagy a név is
 * mellette szól — egy adatbázisba írt rossz azonosító rosszabb, mint a
 * hiányzó. A Spotify ráadásszámai pár nélkül maradnak.
 *
 * `positional: false` mellett a sorrend szerinti kör elmarad: a YouTube
 * Topic-csatornájának számai nem az album sorrendjében jönnek (#146,
 * ADR-007), ott csak a cím párosíthat.
 */
export function matchTracks(
	tracks: TrackToMatch[],
	spotifyTracks: SpotifyTrack[],
	options: { positional?: boolean } = {}
): Record<string, string> {
	const ordered = [...spotifyTracks].sort(
		(a, b) => a.discNumber - b.discNumber || a.trackNumber - b.trackNumber
	);
	const taken = new Set(
		tracks.map((track) => track.spotifyTrackId).filter(Boolean)
	);
	const pending = tracks
		.filter((track) => !track.spotifyTrackId)
		.sort((a, b) => a.index - b.index);
	const matches: Record<string, string> = {};
	const take = (track: TrackToMatch, spotifyTrack: SpotifyTrack) => {
		matches[track.uid] = spotifyTrack.id;
		taken.add(spotifyTrack.id);
	};

	for (const track of pending) {
		const name = normalizeTrackName(track.name);
		const sameName = ordered
			.map((spotifyTrack, at) => ({ spotifyTrack, at }))
			.filter(
				({ spotifyTrack }) =>
					!taken.has(spotifyTrack.id) &&
					!!name &&
					normalizeTrackName(spotifyTrack.name) === name
			)
			.sort(
				(a, b) =>
					Math.abs(a.at + 1 - track.index) -
					Math.abs(b.at + 1 - track.index)
			)[0];

		if (sameName) take(track, sameName.spotifyTrack);
	}

	if (options.positional === false || tracks.length !== ordered.length) {
		return matches;
	}

	for (const track of pending) {
		const spotifyTrack = ordered[track.index - 1];

		if (matches[track.uid] || !spotifyTrack || taken.has(spotifyTrack.id)) {
			continue;
		}

		const sameLength =
			track.durationSec !== null &&
			spotifyTrack.durationMs !== null &&
			Math.abs(track.durationSec - spotifyTrack.durationMs / 1000) <=
				DURATION_TOLERANCE_SEC;
		const similarName =
			similarity(
				normalizeTrackName(track.name),
				normalizeTrackName(spotifyTrack.name)
			) >= MIN_TITLE_SIMILARITY;

		if (sameLength || similarName) take(track, spotifyTrack);
	}

	return matches;
}

/** Egy album a visszatöltéshez, a saját számaival. */
export interface BackfillAlbum {
	/** A dokumentum útvonala, pl. `artist/{uid}/album/{uid}`. */
	path: string;
	name: string;
	artist: string;
	year: number | null;
	spotifyAlbumId: string | null;
	/** Az album saját számai (kiadáshoz kötött ráadások nélkül). */
	tracks: (TrackToMatch & { path: string })[];
}

/** Mely albumok tartoznak egy futás hatókörébe; ami nincs megadva, az nem szűr. */
export interface AlbumScope {
	/** Csak ezeknek az albumoknak az uid-ja (pl. egy gyűjtő példányai). */
	ownedUids?: ReadonlySet<string> | null;
	/** Az előadó neve; a normalizált alak egyezése számít. */
	artist?: string | null;
	/** Az album címe; a normalizált alak egyezése számít. */
	title?: string | null;
}

/** Igaz, ha az album a megadott hatókörben van (cím, név, uid egyaránt). */
export function albumInScope(
	album: Pick<BackfillAlbum, 'path' | 'name' | 'artist'>,
	scope: AlbumScope
): boolean {
	if (!album.name || !album.artist) return false;

	if (
		scope.ownedUids &&
		!scope.ownedUids.has(album.path.split('/').pop() ?? '')
	) {
		return false;
	}

	if (
		scope.artist &&
		normalizeTitle(album.artist) !== normalizeTitle(scope.artist)
	) {
		return false;
	}

	if (
		scope.title &&
		normalizeTitle(album.name) !== normalizeTitle(scope.title)
	) {
		return false;
	}

	return true;
}

/** Amit a visszatöltés a Spotify-tól kér. */
export interface SpotifyCatalog {
	searchAlbums(
		artist: string,
		album: string
	): Promise<SpotifyAlbumCandidate[]>;
	albumTracks(albumId: string): Promise<SpotifyTrack[]>;
}

export interface SpotifyWrite {
	path: string;
	data: { spotifyAlbumId: string } | { spotifyTrackId: string };
}

export interface BackfillReport {
	/** Amit be kell (vagy `confirm` nélkül: be kellene) írni. */
	writes: SpotifyWrite[];
	/** Igaz, ha a `commit` lefutott. */
	committed: boolean;
	/** Albumok, amelyeknek most lett azonosítója. */
	matched: { path: string; spotifyAlbumId: string; score: number }[];
	/** Albumok, amelyeknek a legjobb jelöltjét embernek kell megnéznie. */
	unsure: {
		path: string;
		artist: string;
		name: string;
		candidate: SpotifyAlbumCandidate;
		score: number;
	}[];
	/** Albumok, amelyekre a Spotify nem adott használható jelöltet. */
	unmatched: { path: string; artist: string; name: string }[];
	/** Számok, amelyek az albumuk Spotify-számlistájában nem találtak párt. */
	unmatchedTracks: number;
	/** A hiba, ami miatt a futás a lista vége előtt megállt. */
	stoppedBy: string | null;
}

export interface BackfillOptions {
	albums: BackfillAlbum[];
	spotify: SpotifyCatalog;
	/** Hamis: csak a terv készül el, a `commit` nem fut. */
	confirm: boolean;
	commit: (writes: SpotifyWrite[]) => Promise<void>;
	/** Hamis: csak az albumok kapnak azonosítót, a számok nem. */
	withTracks?: boolean;
	/** Minden feldolgozott album után, a haladás kiírásához. */
	onAlbum?: (album: BackfillAlbum, done: number, total: number) => void;
}

const isSet = (value: string | null | undefined): value is string =>
	typeof value === 'string' && value.trim() !== '';

/**
 * Végigmegy az albumokon, és összeírja, melyik dokumentumra milyen
 * Spotify-azonosító kerüljön. Ami már ki van töltve, azt nem írja felül — a
 * kézzel beírt azonosító erősebb a kitaláltnál. A bizonytalan találatot nem
 * írja be, csak jelenti.
 *
 * Ha a Spotify hibát ad (elfogyott keret, lejárt hitelesítés), megáll, és az
 * addig összegyűlt tervet adja vissza: a következő futás onnan folytatja,
 * mert a már beírt albumokat átugorja.
 */
export async function backfillSpotifyIds(
	options: BackfillOptions
): Promise<BackfillReport> {
	const { albums, spotify, confirm, commit, withTracks = true } = options;
	const report: BackfillReport = {
		writes: [],
		committed: false,
		matched: [],
		unsure: [],
		unmatched: [],
		unmatchedTracks: 0,
		stoppedBy: null,
	};
	const pending = albums.filter(
		(album) =>
			!isSet(album.spotifyAlbumId) ||
			(withTracks &&
				album.tracks.some((track) => !isSet(track.spotifyTrackId)))
	);
	let done = 0;

	for (const album of pending) {
		try {
			let albumId = isSet(album.spotifyAlbumId)
				? album.spotifyAlbumId
				: null;

			if (!albumId) {
				const match = matchAlbum(
					{
						name: album.name,
						artist: album.artist,
						year: album.year,
						trackCount: album.tracks.length || null,
					},
					await spotify.searchAlbums(album.artist, album.name)
				);
				const { path, artist, name } = album;

				if (match.status === 'matched' && match.candidate) {
					albumId = match.candidate.id;
					report.writes.push({
						path,
						data: { spotifyAlbumId: albumId },
					});
					report.matched.push({
						path,
						spotifyAlbumId: albumId,
						score: match.score,
					});
				} else if (match.status === 'unsure' && match.candidate) {
					report.unsure.push({
						path,
						artist,
						name,
						candidate: match.candidate,
						score: match.score,
					});
				} else {
					report.unmatched.push({ path, artist, name });
				}
			}

			const missing = album.tracks.filter(
				(track) => !isSet(track.spotifyTrackId)
			);

			if (albumId && withTracks && missing.length) {
				const matches = matchTracks(
					album.tracks,
					await spotify.albumTracks(albumId)
				);

				for (const track of missing) {
					const spotifyTrackId = matches[track.uid];

					if (spotifyTrackId) {
						report.writes.push({
							path: track.path,
							data: { spotifyTrackId },
						});
					} else {
						report.unmatchedTracks += 1;
					}
				}
			}
		} catch (error) {
			report.stoppedBy =
				error instanceof Error ? error.message : String(error);
			break;
		}

		done += 1;
		options.onAlbum?.(album, done, pending.length);
	}

	if (confirm && report.writes.length) {
		await commit(report.writes);
		report.committed = true;
	}

	return report;
}
