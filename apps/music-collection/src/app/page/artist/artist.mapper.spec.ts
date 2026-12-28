import { ArtistEntity } from '@music-collection/api';

import { toArtistProfile } from './artist.mapper';

const artist = (fields: Partial<ArtistEntity> = {}): ArtistEntity =>
	({
		uid: 'ar1',
		name: 'Opeth',
		description: '',
		sites: [],
		styles: ['death'],
		genre: 'metal',
		formedIn: null,
		...fields,
	}) as unknown as ArtistEntity;

describe('toArtistProfile, YouTube videos (#138, AC-6)', () => {
	it('passes the valid video ids on, in order', () => {
		expect(
			toArtistProfile(
				artist({ youtubeVideoIds: ['dQw4w9WgXcQ', 'rossz', 'aaaaaaaaaaa'] })
			).youtubeVideoIds
		).toEqual(['dQw4w9WgXcQ', 'aaaaaaaaaaa']);
	});

	it('gives an empty list for an artist saved before the field existed', () => {
		expect(toArtistProfile(artist()).youtubeVideoIds).toEqual([]);
		expect(
			toArtistProfile(artist({ youtubeVideoIds: null })).youtubeVideoIds
		).toEqual([]);
	});
});
