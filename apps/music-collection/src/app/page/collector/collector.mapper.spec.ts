import { MediaEnum } from '@music-collection/common/api';

import {
	CollectorAlbumsDocument,
	CollectorCardDocument,
	CollectorProfileDocument,
} from '../../data/collector-profile';
import { NOTE_MAX, TITLE_MAX } from './collector.model';
import {
	toCollectorAlbums,
	toCollectorCardView,
	toCollectorView,
} from './collector.mapper';

const document = (
	changes: Partial<CollectorProfileDocument> = {}
): CollectorProfileDocument =>
	({
		uid: 'u1',
		displayName: 'Zsolt',
		numbers: {
			copies: 312,
			albums: 280,
			artists: 94,
			byFormat: { vinyl: 300, cd: 12 },
			oldestYear: 1971,
			since: 2019,
		},
		points: { total: 1240, completedCollections: 4 },
		badges: [],
		pursuits: [],
		showcase: [],
		...changes,
	}) as CollectorProfileDocument;

describe('toCollectorView: nothing to show', () => {
	it('has no view where no profile is shared', () => {
		expect(toCollectorView(null)).toBeNull();
	});

	/** A document written by an older version has fewer fields, not fewer rights. */
	it('draws a profile that carries almost nothing', () => {
		const view = toCollectorView({ uid: 'u1' } as CollectorProfileDocument);

		expect(view?.numbers.copies).toBe(0);
		expect(view?.badges).toEqual([]);
		expect(view?.hero.initial).toBe('?');
	});
});

describe('toCollectorView: the shelf', () => {
	it('carries the numbers and the formats in a fixed order', () => {
		const view = toCollectorView(document());

		expect(view?.numbers).toEqual({
			copies: 312,
			albums: 280,
			artists: 94,
			oldestYear: 1971,
			since: 2019,
			formats: [
				{ format: 'vinyl', count: 300 },
				{ format: 'cd', count: 12 },
			],
		});
	});

	it('leaves out a format the app does not know', () => {
		const view = toCollectorView(
			document({
				numbers: {
					copies: 1,
					albums: 1,
					artists: 1,
					byFormat: { minidisc: 4 },
					oldestYear: null,
					since: null,
				} as never,
			})
		);

		expect(view?.numbers.formats).toEqual([]);
	});

	it('keeps the place as shared, for the page to name', () => {
		expect(
			toCollectorView(document({ countryCode: 'HU', city: 'Budapest' }))
				?.hero.place
		).toEqual({ city: 'Budapest', countryCode: 'HU' });
	});
});

/**
 * The rules hold the shape of the document but cannot look inside its lists —
 * Firestore rules have no iteration. These are the cases that would otherwise
 * reach a visitor's browser.
 */
describe('toCollectorView: what the rules could not check', () => {
	it('refuses a cover that is not a web address', () => {
		const view = toCollectorView(
			document({
				showcase: [
					{
						title: 'Reign in Blood',
						artistName: 'Slayer',
						year: 1986,
						format: 'vinyl',
						coverUrl: 'javascript:alert(1)',
						editions: [],
					},
				],
			} as never)
		);

		expect(view?.showcase[0].coverUrl).toBeNull();
	});

	it('refuses a plain-http cover', () => {
		const view = toCollectorView(
			document({
				showcase: [{ title: 'A', coverUrl: 'http://shop.test/a.jpg' }],
			} as never)
		);

		expect(view?.showcase[0].coverUrl).toBeNull();
	});

	it('clips a title that would run off the page', () => {
		const view = toCollectorView(
			document({
				showcase: [{ title: 'x'.repeat(TITLE_MAX + 50) }],
			} as never)
		);

		expect(view?.showcase[0].title).toHaveLength(TITLE_MAX);
	});

	it('turns an unknown format into the catch-all', () => {
		const view = toCollectorView(
			document({
				showcase: [{ title: 'A', format: '<script>' }],
			} as never)
		);

		expect(view?.showcase[0].format).toBe('other');
	});

	it('refuses a badge count that is not a count', () => {
		const view = toCollectorView(
			document({
				badges: [{ name: 'Thrash Historian', points: 'many' }],
			} as never)
		);

		expect(view?.badges[0].points).toBe(0);
	});

	/** The badge leads to its collection — or, written without a slug, nowhere. */
	it('carries the slug a badge links to', () => {
		const view = toCollectorView(
			document({
				badges: [
					{ slug: 'bay-area', name: 'Thrash Historian', points: 1 },
					{ name: 'Older Entry', points: 1 },
				],
			} as never)
		);

		expect(view?.badges.map(({ slug }) => slug)).toEqual([
			'bay-area',
			null,
		]);
	});

	/** A progress bar past its end would draw over the page. */
	it('holds a pursuit to its own total', () => {
		const view = toCollectorView(
			document({
				pursuits: [{ name: 'Doom', owned: 99, total: 10 }],
			} as never)
		);

		expect(view?.pursuits[0].progress).toMatchObject({
			owned: 10,
			percentage: 100,
		});
	});

	it('leaves out a pursuit of nothing', () => {
		const view = toCollectorView(
			document({
				pursuits: [{ name: 'Empty', owned: 0, total: 0 }],
			} as never)
		);

		expect(view?.pursuits).toEqual([]);
	});

	it('survives lists that are not lists', () => {
		const view = toCollectorView(
			document({ badges: 'all of them', showcase: null } as never)
		);

		expect(view?.badges).toEqual([]);
		expect(view?.showcase).toEqual([]);
	});
});

describe('toCollectorView: the wishlist', () => {
	const wish = (changes: Record<string, unknown> = {}) => ({
		title: 'Peace Sells',
		artistName: 'Megadeth',
		coverUrl: 'https://e.test/peace.jpg',
		medias: [MediaEnum.vinyl],
		sourceLink: 'https://shop.test/peace',
		...changes,
	});

	it('shows where a record is for sale, and where that leads', () => {
		const view = toCollectorView(document({ wishlist: [wish()] } as never));

		expect(view?.wishlist[0]).toMatchObject({
			sourceLink: 'https://shop.test/peace',
			sourceHost: 'shop.test',
		});
	});

	it('refuses a shop link that is not a web address', () => {
		const view = toCollectorView(
			document({
				wishlist: [wish({ sourceLink: 'javascript:alert(1)' })],
			} as never)
		);

		expect(view?.wishlist[0].sourceLink).toBeNull();
		expect(view?.wishlist[0].sourceHost).toBeNull();
	});

	it('keeps only formats the app knows', () => {
		const view = toCollectorView(
			document({
				wishlist: [wish({ medias: ['vinyl', 'wax cylinder'] })],
			} as never)
		);

		expect(view?.wishlist[0].medias).toEqual([MediaEnum.vinyl]);
	});

	it('has an empty wishlist where none was shared', () => {
		expect(toCollectorView(document())?.wishlist).toEqual([]);
	});
});

/**
 * The page of a collector who shared no shelf. Everything on it came out of
 * the directory entry, which is the smaller of the two consents — so what the
 * page may say is smaller too.
 */
describe('toCollectorCardView', () => {
	const card = (changes: Partial<CollectorCardDocument> = {}) =>
		({
			uid: 'u2',
			displayName: 'Anna',
			copies: 0,
			points: 0,
			badges: [],
			collecting: [{ slug: 'doom', name: 'Doom Essentials' }],
			hasPage: false,
			updatedAt: 1,
			...changes,
		}) as CollectorCardDocument;

	it('names the collections the collector is after', () => {
		const view = toCollectorCardView(card());

		expect(view?.hero.displayName).toBe('Anna');
		expect(view?.pursuits).toEqual([
			{ slug: 'doom', name: 'Doom Essentials', progress: null },
		]);
	});

	/** How far along is a fact about the shelf, and this page has no shelf. */
	it('says nothing about how far along they are', () => {
		const view = toCollectorCardView(card());

		expect(view?.hasShelf).toBe(false);
		expect(view?.numbers.copies).toBe(0);
		expect(view?.points.total).toBe(0);
		expect(view?.showcase).toEqual([]);
	});

	it('has no page where there is no entry', () => {
		expect(toCollectorCardView(null)).toBeNull();
	});

	/**
	 * An entry carrying slugs alone was written before the names travelled.
	 * A slug names nothing a visitor would recognise, and a page of unnamed
	 * chips is worse than none.
	 */
	it('has no page where nothing in the entry can be named', () => {
		expect(
			toCollectorCardView(card({ collecting: ['doom'] } as never))
		).toBeNull();
	});

	it('survives an entry whose list is not a list', () => {
		expect(
			toCollectorCardView(card({ collecting: 'everything' } as never))
		).toBeNull();
	});
});

describe('toCollectorAlbums', () => {
	it('is empty where no list was published', () => {
		expect(toCollectorAlbums(null)).toEqual({ count: 0, albums: [] });
	});

	it('carries the shelf as it was written', () => {
		const albums = toCollectorAlbums({
			uid: 'u1',
			count: 2,
			albums: [
				{
					title: 'Reign in Blood',
					artistName: 'Slayer',
					year: 1986,
					format: 'vinyl',
				},
				{
					title: 'Powerslave',
					artistName: 'Iron Maiden',
					year: 1984,
					format: 'cd',
				},
			],
		} as CollectorAlbumsDocument);

		expect(albums.count).toBe(2);
		expect(albums.albums[1]).toEqual({
			title: 'Powerslave',
			artistName: 'Iron Maiden',
			year: 1984,
			format: 'cd',
		});
	});

	/** The same border post as the page: the list is somebody else's writing. */
	it('clips and tames what the rules could not check', () => {
		const albums = toCollectorAlbums({
			uid: 'u1',
			count: 'lots',
			albums: [{ title: 'x'.repeat(TITLE_MAX + 20), format: '<script>' }],
		} as unknown as CollectorAlbumsDocument);

		expect(albums.albums[0].title).toHaveLength(TITLE_MAX);
		expect(albums.albums[0].format).toBe('other');
		// A count that is not a count falls back to the rows there are.
		expect(albums.count).toBe(1);
	});
});

describe('toCollectorView: the favourites', () => {
	const favourite = (changes: Record<string, unknown> = {}) => ({
		title: 'Powerslave',
		artistName: 'Iron Maiden',
		stars: 5,
		note: 'The one to own',
		...changes,
	});

	it('carries what the collector said, stars and all', () => {
		const view = toCollectorView(
			document({ favourites: [favourite()] } as never)
		);

		expect(view?.favourites).toEqual([
			{
				title: 'Powerslave',
				artistName: 'Iron Maiden',
				stars: 5,
				note: 'The one to own',
			},
		]);
	});

	it('has none where the collector shares none', () => {
		expect(toCollectorView(document())?.favourites).toEqual([]);
	});

	/**
	 * The rules can hold the length of the list but cannot look inside it, so
	 * a document claiming eleven stars for a record would otherwise draw
	 * eleven of them.
	 */
	it('drops a verdict whose stars this app could not have given', () => {
		const view = toCollectorView(
			document({
				favourites: [
					favourite({ stars: 11 }),
					favourite({ stars: 0 }),
					favourite({ stars: 4.5 }),
					favourite({ stars: '5' }),
					favourite({ title: 'Kept', stars: 4 }),
				],
			} as never)
		);

		expect(view?.favourites.map((item) => item.title)).toEqual(['Kept']);
	});

	it('drops a verdict about a record with no name', () => {
		const view = toCollectorView(
			document({ favourites: [favourite({ title: '' })] } as never)
		);

		expect(view?.favourites).toEqual([]);
	});

	it('clips a line that would run off the page', () => {
		const view = toCollectorView(
			document({
				favourites: [favourite({ note: 'x'.repeat(NOTE_MAX + 50) })],
			} as never)
		);

		expect(view?.favourites[0].note).toHaveLength(NOTE_MAX);
	});

	it('stops at the ten the page carries', () => {
		const view = toCollectorView(
			document({
				favourites: Array.from({ length: 24 }, (_unused, index) =>
					favourite({ title: `Record ${index}` })
				),
			} as never)
		);

		expect(view?.favourites).toHaveLength(10);
	});
});
