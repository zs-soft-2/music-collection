import type { DocumentSnapshot, Firestore } from 'firebase-admin/firestore';

import {
	GenreSlugSync,
	needsGenreSlugs,
	sameSlugs,
	slugsOfFirstGenre,
	toTaxonomy,
	unionSlugs,
} from './genre-slugs';

const taxonomy = toTaxonomy([
	{ id: 'rock', name: 'Rock' },
	{ id: 'jazz', name: 'Jazz' },
]);

describe('slugsOfFirstGenre', () => {
	it('takes the first name the taxonomy knows', () => {
		expect(slugsOfFirstGenre(taxonomy, 'Jazz', 'Rock')).toEqual(['jazz']);
		expect(slugsOfFirstGenre(taxonomy, null, 'Rock')).toEqual(['rock']);
		expect(slugsOfFirstGenre(taxonomy, 'Polka', 'Rock')).toEqual(['rock']);
	});

	it('accepts the slug itself', () => {
		expect(slugsOfFirstGenre(taxonomy, 'jazz')).toEqual(['jazz']);
	});

	it('is empty where no name is known', () => {
		expect(slugsOfFirstGenre(taxonomy, 'Polka', undefined, '')).toEqual([]);
	});
});

describe('unionSlugs and sameSlugs', () => {
	it('unites, sorts and drops repeats', () => {
		expect(unionSlugs([['rock', 'jazz'], ['rock'], null, 'x'])).toEqual([
			'jazz',
			'rock',
		]);
	});

	it('compares regardless of order, and not with repeats', () => {
		expect(sameSlugs(['rock', 'jazz'], ['jazz', 'rock'])).toBe(true);
		expect(sameSlugs(['rock'], ['jazz'])).toBe(false);
		expect(sameSlugs(['rock', 'rock'], ['rock', 'jazz'])).toBe(false);
		expect(sameSlugs(undefined, [])).toBe(false);
		expect(sameSlugs([], [])).toBe(true);
	});
});

describe('needsGenreSlugs', () => {
	const inputs = ['genre', 'artist.uid'];

	it('asks on create and where the field is missing', () => {
		expect(needsGenreSlugs(undefined, { genre: 'Rock' }, inputs)).toBe(
			true
		);
		expect(
			needsGenreSlugs(
				{ genre: 'Rock', genreSlugs: ['rock'] },
				{ genre: 'Rock' },
				inputs
			)
		).toBe(true);
	});

	it('asks when an input changes, nested ones too', () => {
		const before = {
			genre: 'Rock',
			artist: { uid: 'a' },
			genreSlugs: ['rock'],
		};

		expect(
			needsGenreSlugs(before, { ...before, genre: 'Jazz' }, inputs)
		).toBe(true);
		expect(
			needsGenreSlugs(before, { ...before, artist: { uid: 'b' } }, inputs)
		).toBe(true);
	});

	it('stays quiet on any other write, and on its own', () => {
		const before = { genre: 'Rock', name: 'A', genreSlugs: ['rock'] };

		expect(needsGenreSlugs(before, { ...before, name: 'B' }, inputs)).toBe(
			false
		);
		expect(
			needsGenreSlugs(
				{ ...before, genreSlugs: [] },
				{ ...before, genreSlugs: ['rock'] },
				inputs
			)
		).toBe(false);
	});

	it('does nothing for a delete', () => {
		expect(needsGenreSlugs({ genre: 'Rock' }, undefined, inputs)).toBe(
			false
		);
	});
});

/**
 * A Firestore annyi része, amennyit a `GenreSlugSync` használ: dokumentum
 * olvasás, egyenlőség-szűrés kollekcióra és collection-groupra, batch update.
 */
interface FakeQuery {
	doc(id: string): unknown;
	where(field: string, op: string, value: unknown): FakeQuery;
	limit(count: number): FakeQuery;
	get(): Promise<{ docs: DocumentSnapshot[] }>;
}

class FakeFirestore {
	public readonly documents = new Map<string, Record<string, unknown>>();
	public writes = 0;

	public constructor(seed: Record<string, Record<string, unknown>>) {
		for (const [path, data] of Object.entries(seed)) {
			this.documents.set(path, { ...data });
		}
	}

	public collection(name: string) {
		return this.query(
			(path) =>
				path.split('/').length === 2 && path.startsWith(`${name}/`),
			name
		);
	}

	public collectionGroup(name: string) {
		return this.query((path) => {
			const segments = path.split('/');

			return segments[segments.length - 2] === name;
		}, name);
	}

	public batch() {
		const pending: [string, Record<string, unknown>][] = [];

		return {
			update: (
				reference: { path: string },
				data: Record<string, unknown>
			) => pending.push([reference.path, data]),
			commit: async () => {
				for (const [path, data] of pending) {
					this.documents.set(path, {
						...this.documents.get(path),
						...data,
					});
					this.writes += 1;
				}
			},
		};
	}

	public snapshot(path: string): DocumentSnapshot {
		const data = this.documents.get(path);

		return {
			id: path.split('/').pop(),
			exists: !!data,
			ref: this.reference(path),
			data: () => data,
			get: (field: string) =>
				field
					.split('.')
					.reduce<unknown>(
						(value, key) =>
							value && typeof value === 'object'
								? (value as Record<string, unknown>)[key]
								: undefined,
						data
					),
		} as unknown as DocumentSnapshot;
	}

	private reference(path: string): unknown {
		const segments = path.split('/');
		const collectionPath = segments.slice(0, -1).join('/');
		const parentDocument =
			segments.length > 2 ? segments.slice(0, -2).join('/') : null;

		return {
			path,
			id: segments[segments.length - 1],
			get: async () => this.snapshot(path),
			parent: {
				id: segments[segments.length - 2],
				path: collectionPath,
				parent: parentDocument ? this.reference(parentDocument) : null,
			},
		};
	}

	private query(
		member: (path: string) => boolean,
		name: string,
		filters: [string, unknown][] = [],
		limit = Infinity
	): FakeQuery {
		const run = () =>
			[...this.documents.keys()]
				.filter(member)
				.map((path) => this.snapshot(path))
				.filter((snapshot) =>
					filters.every(
						([field, value]) => snapshot.get(field) === value
					)
				)
				.slice(0, limit);

		return {
			doc: (id: string) => this.reference(`${name}/${id}`),
			where: (field: string, _op: string, value: unknown) =>
				this.query(member, name, [...filters, [field, value]], limit),
			limit: (count: number) => this.query(member, name, filters, count),
			get: async () => ({ docs: run() }),
		};
	}
}

function catalog(): FakeFirestore {
	return new FakeFirestore({
		'genre/rock': { name: 'Rock' },
		'genre/jazz': { name: 'Jazz' },
		'artist/a1': { uid: 'a1', genre: 'Rock' },
		'artist/a1/album/b1': { uid: 'b1', artist: { uid: 'a1' } },
		'artist/a1/album/b2': {
			uid: 'b2',
			genre: 'Jazz',
			artist: { uid: 'a1' },
		},
		'artist/a1/album/b1/release/r1': { uid: 'r1', album: { uid: 'b1' } },
		'track/t1': { uid: 't1', albumUid: 'b1' },
		'track/t2': { uid: 't2', albumUid: 'b2' },
		'contribution/c1': { albumUid: 'b2', musicianUid: 'm1' },
		'membership/s1': { artistUid: 'a1', musicianUid: 'm1' },
		'musician/m1': { uid: 'm1' },
	});
}

function slugs(store: FakeFirestore, path: string): unknown {
	return store.documents.get(path)?.['genreSlugs'];
}

describe('GenreSlugSync', () => {
	it('carries an artist genre down to everything under it', async () => {
		const store = catalog();
		const sync = new GenreSlugSync(store as unknown as Firestore);

		await sync.artistWritten(store.snapshot('artist/a1'));

		expect(slugs(store, 'artist/a1')).toEqual(['rock']);
		// Az albumnak nincs saját műfaja: az előadóé.
		expect(slugs(store, 'artist/a1/album/b1')).toEqual(['rock']);
		// A saját műfaj erősebb.
		expect(slugs(store, 'artist/a1/album/b2')).toEqual(['jazz']);
		expect(slugs(store, 'artist/a1/album/b1/release/r1')).toEqual(['rock']);
		expect(slugs(store, 'track/t1')).toEqual(['rock']);
		expect(slugs(store, 'track/t2')).toEqual(['jazz']);
		expect(slugs(store, 'contribution/c1')).toEqual(['jazz']);
		expect(slugs(store, 'membership/s1')).toEqual(['rock']);
		// A zenész: a zenekara (rock) és a közreműködése (jazz).
		expect(slugs(store, 'musician/m1')).toEqual(['jazz', 'rock']);
	});

	it('writes nothing the second time round', async () => {
		const store = catalog();
		const sync = new GenreSlugSync(store as unknown as Firestore);

		await sync.artistWritten(store.snapshot('artist/a1'));
		const first = store.writes;

		expect(await sync.artistWritten(store.snapshot('artist/a1'))).toBe(0);
		expect(store.writes).toBe(first);
	});

	it('follows an album that changes genre', async () => {
		const store = catalog();
		const sync = new GenreSlugSync(store as unknown as Firestore);

		await sync.artistWritten(store.snapshot('artist/a1'));
		store.documents.set('artist/a1/album/b1', {
			...store.documents.get('artist/a1/album/b1'),
			genre: 'Jazz',
		});
		await sync.albumWritten(store.snapshot('artist/a1/album/b1'));

		expect(slugs(store, 'artist/a1/album/b1')).toEqual(['jazz']);
		expect(slugs(store, 'artist/a1/album/b1/release/r1')).toEqual(['jazz']);
		expect(slugs(store, 'track/t1')).toEqual(['jazz']);
	});

	it('gives a new track, release and membership their genre', async () => {
		const store = catalog();
		const sync = new GenreSlugSync(store as unknown as Firestore);

		await sync.trackWritten(store.snapshot('track/t2'));
		await sync.releaseWritten(
			store.snapshot('artist/a1/album/b1/release/r1')
		);
		await sync.membershipWritten(
			undefined,
			store.snapshot('membership/s1')
		);

		expect(slugs(store, 'track/t2')).toEqual(['jazz']);
		expect(slugs(store, 'artist/a1/album/b1/release/r1')).toEqual(['rock']);
		expect(slugs(store, 'membership/s1')).toEqual(['rock']);
		expect(slugs(store, 'musician/m1')).toEqual(['rock']);
	});

	it('takes a genre away from a musician with the contribution', async () => {
		const store = catalog();
		const sync = new GenreSlugSync(store as unknown as Firestore);

		await sync.artistWritten(store.snapshot('artist/a1'));
		const before = store.documents.get('contribution/c1');

		store.documents.delete('contribution/c1');
		await sync.contributionWritten(before, null);

		expect(slugs(store, 'musician/m1')).toEqual(['rock']);
	});

	it('finds the album of a release kept at the root', async () => {
		const store = catalog();

		store.documents.set('release/r9', { uid: 'r9', album: { uid: 'b2' } });
		const sync = new GenreSlugSync(store as unknown as Firestore);

		await sync.releaseWritten(store.snapshot('release/r9'));

		expect(slugs(store, 'release/r9')).toEqual(['jazz']);
	});
});
