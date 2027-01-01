import { ReleaseEntity } from '@music-collection/api';

import { newestPressingFirst, toPressingRow } from './pressing-row';

const release = (overrides: Partial<ReleaseEntity> = {}): ReleaseEntity =>
	({
		uid: '1',
		name: 'Nevermind — UK press',
		date: new Date('1991-09-24').getTime(),
		media: 'vinyl',
		country: 'UK & Europe',
		formatDescription: 'LP',
		album: {
			uid: 'album-1',
			name: 'Nevermind',
			coverImageUrl: 'https://example.test/cover.jpg',
		},
		artist: { uid: 'artist-1', name: 'Nirvana' },
		label: { uid: 'label-1', name: 'Sub Pop' },
		...overrides,
	}) as ReleaseEntity;

/** Hands the key back: the words are the dictionary's to test. */
const pressingRow = (entity: ReleaseEntity) =>
	toPressingRow(entity, (key) => key);

describe('pressing rows', () => {
	it('reads a pressing as one line: the record, who made it, what it is', () => {
		expect(pressingRow(release())).toEqual(
			expect.objectContaining({
				uid: '1',
				name: 'Nevermind — UK press',
				albumUid: 'album-1',
				albumName: 'Nevermind',
				artistUid: 'artist-1',
				artistName: 'Nirvana',
				coverUrl: 'https://example.test/cover.jpg',
				year: 1991,
				format: 'vinyl',
				formatDescription: 'LP',
				labelUid: 'label-1',
				labelName: 'Sub Pop',
				country: 'UK & Europe',
			})
		);
	});

	it('tells the album on a format apart from a pressing of it', () => {
		const row = pressingRow(
			release({ generic: true, label: null, country: null })
		);

		expect(row).toEqual(
			expect.objectContaining({
				generic: true,
				labelUid: null,
				labelName: null,
				country: null,
			})
		);
		expect(pressingRow(release()).generic).toBe(false);
	});

	it('falls back to the album name when the pressing was left unnamed', () => {
		expect(pressingRow(release({ name: '' })).name).toBe('Nevermind');
	});

	it('names a pressing with no name and no album as untitled', () => {
		expect(pressingRow(release({ name: '', album: undefined })).name).toBe(
			'common.untitledPressing'
		);
	});

	it('says nothing about a year it has no date for', () => {
		expect(
			pressingRow(release({ date: undefined as never })).year
		).toBeNull();
	});

	it('puts the newest pressing first and the undated ones last', () => {
		const rows = [
			pressingRow(release({ uid: 'a', date: undefined as never })),
			pressingRow(release({ uid: 'b' })),
			pressingRow(
				release({ uid: 'c', date: new Date('2011-01-01').getTime() })
			),
		];

		expect(newestPressingFirst(rows).map((row) => row.uid)).toEqual([
			'c',
			'b',
			'a',
		]);
	});

	/** AC-4 of #79: the stored album's entered address wins over its attachment. */
	it('draws the cover from the entered address over the attached one', () => {
		expect(
			pressingRow(
				release({
					album: {
						uid: 'album-1',
						name: 'Nevermind',
						coverImageUrl: 'https://example.test/cover.jpg',
						coverImage: { filePath: 'https://storage/doc.jpg' },
					},
				} as Partial<ReleaseEntity>)
			).coverUrl
		).toBe('https://example.test/cover.jpg');
	});
});
