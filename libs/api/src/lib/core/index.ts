/**
 * The framework-free core contracts live in `@music-collection/core/api`;
 * this barrel passes them on and adds what still needs Angular (the Firestore
 * client, the MusicBrainz client, the Discogs lookup, the Spotify pairing and the YouTube search)
 * or the domain entities (export/import, the user's own collection and
 * wishlist).
 */
export * from '@music-collection/core/api';

export * from './discogs';
export * from './entity-quantity/entity-quantity-data.service';
export * from './export-import';
export * from './firebase';
export * from './musicbrainz';
export * from './navigation';
export * from './spotify';
export * from './user/user-data.service';
export * from './youtube';
