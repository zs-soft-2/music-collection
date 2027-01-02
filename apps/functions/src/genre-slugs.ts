/**
 * A katalógus-dokumentumok műfaja slugként: `genreSlugs: string[]` (#156,
 * ADR-008). A Firestore-szabály (műfaj-admin, #160) és a szerverről lapozó
 * admin listák (#157) ebből dolgoznak, a szülő olvasása nélkül.
 *
 * Kinek mi a műfaja — ugyanaz a szabály, mint a műfaj-bundle-é
 * (`catalog-bundles.ts` `genreSlice`):
 * - előadó: a saját `genre`-je;
 * - album: a saját `genre`-je, ha nincs, az előadójáé;
 * - kiadás, szám, közreműködés: az albumáé;
 * - tagság: az előadójáé;
 * - zenész: a tagságai és a közreműködései műfajainak uniója.
 *
 * A dokumentumok a műfaj NEVÉT írják (`'Rock'`), a mező a taxonómia slugját
 * (`genre/{slug}`). Egy név, amit a taxonómia nem ismer, üres listát ad.
 *
 * Az írás bélyeg nélküli (`writeServerOnlyFields`): a mező nem a kliens-cache
 * dolga.
 */

import { DocumentSnapshot, Firestore } from 'firebase-admin/firestore';

import { ServerOnlyUpdate, writeServerOnlyFields } from './catalog-sync';

export const GENRE_SLUGS_FIELD = 'genreSlugs';

const GENRE_COLLECTION = 'genre';
const ARTIST_COLLECTION = 'artist';
const ALBUM_COLLECTION = 'album';
const RELEASE_COLLECTION = 'release';
const TRACK_COLLECTION = 'track';
const CONTRIBUTION_COLLECTION = 'contribution';
const MEMBERSHIP_COLLECTION = 'membership';
const MUSICIAN_COLLECTION = 'musician';

type Data = Record<string, unknown> | undefined;

/** A taxonómia: műfajnév (és maga a slug is) → slug. */
export type Taxonomy = ReadonlyMap<string, string>;

export function toTaxonomy(
	genres: readonly { id: string; name: unknown }[]
): Taxonomy {
	const taxonomy = new Map<string, string>();

	for (const { id, name } of genres) {
		taxonomy.set(id, id);

		if (typeof name === 'string' && name) {
			taxonomy.set(name, id);
		}
	}

	return taxonomy;
}

/**
 * Az első jelölt műfajnév slugja egyelemű listában, vagy üres lista. Az album
 * így adja a saját műfaját, és csak annak hiányában az előadóét.
 */
export function slugsOfFirstGenre(
	taxonomy: Taxonomy,
	...names: unknown[]
): string[] {
	for (const name of names) {
		if (typeof name !== 'string' || !name) {
			continue;
		}

		const slug = taxonomy.get(name);

		if (slug) {
			return [slug];
		}
	}

	return [];
}

/** Több lista slugjainak rendezett, ismétlés nélküli uniója. */
export function unionSlugs(lists: readonly unknown[]): string[] {
	const slugs = new Set<string>();

	for (const list of lists) {
		if (!Array.isArray(list)) {
			continue;
		}

		for (const slug of list) {
			if (typeof slug === 'string' && slug) {
				slugs.add(slug);
			}
		}
	}

	return [...slugs].sort();
}

/** Ugyanaz-e a tárolt érték, mint a kiszámolt (sorrendtől függetlenül). */
export function sameSlugs(current: unknown, next: readonly string[]): boolean {
	if (!Array.isArray(current) || current.length !== next.length) {
		return false;
	}

	const stored = unionSlugs([current]);
	const wanted = unionSlugs([next]);

	return (
		stored.length === current.length &&
		stored.length === wanted.length &&
		stored.every((slug, index) => slug === wanted[index])
	);
}

function valueAt(data: Data, path: string): unknown {
	return path
		.split('.')
		.reduce<unknown>(
			(value, key) =>
				value && typeof value === 'object'
					? (value as Record<string, unknown>)[key]
					: undefined,
			data
		);
}

/**
 * Kell-e egy írás után újraszámolni. Csak akkor, ha a dokumentum most jött
 * létre, ha a műfaját meghatározó mező változott, vagy ha a mező hiányzik (egy
 * teljes felülírás elvitte). Minden más írás — a név, a borító, és a mező
 * saját írása is — olvasás nélkül áll meg, így a visszatöltés és a lánc sem
 * indít újabb kört.
 */
export function needsGenreSlugs(
	before: Data,
	after: Data,
	inputs: readonly string[]
): boolean {
	if (!after) {
		return false;
	}

	if (!before || !Array.isArray(after[GENRE_SLUGS_FIELD])) {
		return true;
	}

	return inputs.some(
		(path) =>
			JSON.stringify(valueAt(before, path) ?? null) !==
			JSON.stringify(valueAt(after, path) ?? null)
	);
}

function text(value: unknown): string | null {
	return typeof value === 'string' && value ? value : null;
}

/** Egy írás a listába, ha a tárolt érték eltér a kiszámolttól. */
function pending(
	updates: ServerOnlyUpdate[],
	snapshot: DocumentSnapshot,
	slugs: string[]
): void {
	if (snapshot.exists && !sameSlugs(snapshot.get(GENRE_SLUGS_FIELD), slugs)) {
		updates.push({
			reference: snapshot.ref,
			data: { [GENRE_SLUGS_FIELD]: slugs },
		});
	}
}

/**
 * A triggerek közös munkája. Minden lépés a forrásmezőkből (`genre`) számol,
 * nem a már tárolt `genreSlugs`-ból, így nem számít, melyik trigger fut le
 * előbb. Kivétel a zenész: az ő műfaja a tagságai és a közreműködései tárolt
 * mezőjéből jön, ezért azok írása után kérjük.
 */
export class GenreSlugSync {
	private taxonomyCache: Taxonomy | null = null;

	public constructor(private readonly database: Firestore) {}

	public async taxonomy(): Promise<Taxonomy> {
		if (!this.taxonomyCache) {
			const genres = await this.database
				.collection(GENRE_COLLECTION)
				.get();

			this.taxonomyCache = toTaxonomy(
				genres.docs.map((document) => ({
					id: document.id,
					name: document.get('name'),
				}))
			);
		}

		return this.taxonomyCache;
	}

	/** Egy előadó írása: ő maga, az albumai és azok gyerekei, a tagságai. */
	public async artistWritten(artist: DocumentSnapshot): Promise<number> {
		const taxonomy = await this.taxonomy();
		const artistGenre = artist.get('genre');
		const updates: ServerOnlyUpdate[] = [];

		pending(updates, artist, slugsOfFirstGenre(taxonomy, artistGenre));

		const albums = await this.database
			.collectionGroup(ALBUM_COLLECTION)
			.where('artist.uid', '==', artist.id)
			.get();
		const musicians = new Set<string>();

		for (const album of albums.docs) {
			const slugs = slugsOfFirstGenre(
				taxonomy,
				album.get('genre'),
				artistGenre
			);

			pending(updates, album, slugs);
			await this.albumChildren(
				text(album.get('uid')) ?? album.id,
				slugs,
				updates,
				musicians
			);
		}

		const memberships = await this.database
			.collection(MEMBERSHIP_COLLECTION)
			.where('artistUid', '==', artist.id)
			.get();

		for (const membership of memberships.docs) {
			pending(
				updates,
				membership,
				slugsOfFirstGenre(taxonomy, artistGenre)
			);
			this.remember(musicians, membership.get('musicianUid'));
		}

		return this.finish(updates, musicians);
	}

	/** Egy album írása: ő maga, a kiadásai, a számai, a közreműködései. */
	public async albumWritten(album: DocumentSnapshot): Promise<number> {
		const slugs = await this.albumSlugs(album);
		const updates: ServerOnlyUpdate[] = [];
		const musicians = new Set<string>();

		pending(updates, album, slugs);
		await this.albumChildren(
			text(album.get('uid')) ?? album.id,
			slugs,
			updates,
			musicians
		);

		return this.finish(updates, musicians);
	}

	/** Egy kiadás írása: az albuma műfaja. */
	public async releaseWritten(release: DocumentSnapshot): Promise<number> {
		const parent = release.ref.parent.parent;
		const album =
			parent && parent.parent?.id === ALBUM_COLLECTION
				? await parent.get()
				: await this.albumByUid(text(release.get('album.uid')));
		const updates: ServerOnlyUpdate[] = [];

		pending(updates, release, album ? await this.albumSlugs(album) : []);

		return this.finish(updates, new Set());
	}

	/** Egy szám írása: az albuma műfaja. */
	public async trackWritten(track: DocumentSnapshot): Promise<number> {
		const updates: ServerOnlyUpdate[] = [];

		pending(
			updates,
			track,
			await this.slugsOfAlbumUid(text(track.get('albumUid')))
		);

		return this.finish(updates, new Set());
	}

	/**
	 * Egy közreműködés írása vagy törlése: az albuma műfaja, és a zenész
	 * (a régi és az új is, ha a zenész cserélődött) újraszámolása.
	 */
	public async contributionWritten(
		before: Data,
		after: DocumentSnapshot | null
	): Promise<number> {
		const updates: ServerOnlyUpdate[] = [];
		const musicians = new Set<string>();

		this.remember(musicians, before?.['musicianUid']);

		if (after?.exists) {
			pending(
				updates,
				after,
				await this.slugsOfAlbumUid(text(after.get('albumUid')))
			);
			this.remember(musicians, after.get('musicianUid'));
		}

		return this.finish(updates, musicians);
	}

	/** Egy tagság írása vagy törlése: az előadója műfaja, és a zenész. */
	public async membershipWritten(
		before: Data,
		after: DocumentSnapshot | null
	): Promise<number> {
		const updates: ServerOnlyUpdate[] = [];
		const musicians = new Set<string>();

		this.remember(musicians, before?.['musicianUid']);

		if (after?.exists) {
			const artistUid = text(after.get('artistUid'));
			const artist = artistUid
				? await this.database
						.collection(ARTIST_COLLECTION)
						.doc(artistUid)
						.get()
				: null;

			pending(
				updates,
				after,
				slugsOfFirstGenre(await this.taxonomy(), artist?.get('genre'))
			);
			this.remember(musicians, after.get('musicianUid'));
		}

		return this.finish(updates, musicians);
	}

	/** Az album műfaja: a saját `genre`-je, vagy az előadójáé. */
	private async albumSlugs(album: DocumentSnapshot): Promise<string[]> {
		const taxonomy = await this.taxonomy();
		const own = slugsOfFirstGenre(taxonomy, album.get('genre'));

		if (own.length) {
			return own;
		}

		// Az előadó alatti albumnál a szülő maga az előadó; a gyökérbeli
		// (2022-es) albumnál a beágyazott hivatkozás.
		const parent = album.ref.parent.parent;
		const artistUid =
			parent?.parent.id === ARTIST_COLLECTION
				? parent.id
				: text(album.get('artist.uid'));
		const artist = artistUid
			? await this.database
					.collection(ARTIST_COLLECTION)
					.doc(artistUid)
					.get()
			: null;

		return slugsOfFirstGenre(taxonomy, artist?.get('genre'));
	}

	private async slugsOfAlbumUid(uid: string | null): Promise<string[]> {
		const album = await this.albumByUid(uid);

		return album ? this.albumSlugs(album) : [];
	}

	/**
	 * Az album az azonosítója szerint. Az előadó alatti példány az igazi; a
	 * gyökérben csak 2022-es maradék él, azt csak akkor vesszük, ha nincs más.
	 */
	private async albumByUid(
		uid: string | null
	): Promise<DocumentSnapshot | null> {
		if (!uid) {
			return null;
		}

		const found = await this.database
			.collectionGroup(ALBUM_COLLECTION)
			.where('uid', '==', uid)
			.limit(2)
			.get();

		return (
			found.docs.find((document) => document.ref.parent.parent) ??
			found.docs[0] ??
			null
		);
	}

	/** Egy album gyerekei: kiadások, számok, közreműködések. */
	private async albumChildren(
		albumUid: string,
		slugs: string[],
		updates: ServerOnlyUpdate[],
		musicians: Set<string>
	): Promise<void> {
		const [releases, tracks, contributions] = await Promise.all([
			this.database
				.collectionGroup(RELEASE_COLLECTION)
				.where('album.uid', '==', albumUid)
				.get(),
			this.database
				.collection(TRACK_COLLECTION)
				.where('albumUid', '==', albumUid)
				.get(),
			this.database
				.collection(CONTRIBUTION_COLLECTION)
				.where('albumUid', '==', albumUid)
				.get(),
		]);

		for (const document of [
			...releases.docs,
			...tracks.docs,
			...contributions.docs,
		]) {
			pending(updates, document, slugs);
		}

		for (const contribution of contributions.docs) {
			this.remember(musicians, contribution.get('musicianUid'));
		}
	}

	private remember(musicians: Set<string>, uid: unknown): void {
		const musicianUid = text(uid);

		if (musicianUid) {
			musicians.add(musicianUid);
		}
	}

	/**
	 * Kiírja a függő írásokat, utána számolja újra a zenészeket: az ő műfajuk a
	 * tagságaik és a közreműködéseik már kiírt mezőjéből jön.
	 */
	private async finish(
		updates: ServerOnlyUpdate[],
		musicians: Set<string>
	): Promise<number> {
		let written = await writeServerOnlyFields(this.database, updates);

		if (musicians.size) {
			const musicianUpdates: ServerOnlyUpdate[] = [];

			for (const uid of musicians) {
				const [musician, memberships, contributions] =
					await Promise.all([
						this.database
							.collection(MUSICIAN_COLLECTION)
							.doc(uid)
							.get(),
						this.database
							.collection(MEMBERSHIP_COLLECTION)
							.where('musicianUid', '==', uid)
							.get(),
						this.database
							.collection(CONTRIBUTION_COLLECTION)
							.where('musicianUid', '==', uid)
							.get(),
					]);

				pending(
					musicianUpdates,
					musician,
					unionSlugs(
						[...memberships.docs, ...contributions.docs].map(
							(document) => document.get(GENRE_SLUGS_FIELD)
						)
					)
				);
			}

			written += await writeServerOnlyFields(
				this.database,
				musicianUpdates
			);
		}

		return written;
	}
}
