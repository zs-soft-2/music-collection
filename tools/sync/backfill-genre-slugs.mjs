#!/usr/bin/env node
/**
 * Writes `genreSlugs` onto every catalog document that has a genre: artist,
 * album, release, track, contribution, membership and musician (#156,
 * ADR-008).
 *
 *   node tools/sync/backfill-genre-slugs.mjs [--env dev|prod]
 *     [--read-all] [--catch-up] [--confirm]
 *
 * The rule is the one the triggers keep (apps/functions/src/genre-slugs.ts)
 * and the genre bundles are built by:
 * - artist: its own `genre`;
 * - album: its own `genre`, or its artist's;
 * - release, track, contribution: their album's;
 * - membership: its artist's;
 * - musician: the union of their memberships' and contributions'.
 *
 * Documents name the genre (`'Rock'`), the field holds the taxonomy's slug
 * (`genre/{slug}`). A name the taxonomy does not know gives an empty list,
 * and is counted.
 *
 * The triggers look after every write from now on; this is for what was
 * there before them, and for the 2022 albums and releases at the root,
 * which nothing writes and so no trigger ever sees.
 *
 * Artists, albums, tracks, contributions and memberships are read from
 * their published bundles (`bundle-reader`): a Storage download, not a read
 * per document. Releases and musicians have no bundle and are read whole —
 * that is where this run's reads go. The stored `genreSlugs` in a bundle may
 * be older than the one in Firestore (the field is written without a stamp),
 * so a run after the triggers may write a few documents again; the value is
 * the same, and it costs a write, nothing more.
 *
 * The writes are NOT stamped (`writeServerOnlyFields`): the field is the
 * server's, and a stamp would send every client to download the catalog
 * again.
 *
 * Without --confirm it reads and prints what it would write. Needs Firebase
 * Admin credentials (GOOGLE_APPLICATION_CREDENTIALS or `gcloud auth
 * application-default login`).
 */

import { parseArgs } from 'node:util';

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

import { readFeatureDocuments } from './bundle-reader.mjs';
import {
	CATALOG_SYNC_DOCUMENT,
	SYNC_COLLECTION,
	writeServerOnlyFields,
} from './catalog-sync.mjs';
import { ENV_OPTION, readEnvironment } from './environment.mjs';

const FIELD = 'genreSlugs';

const { values: options } = parseArgs({
	options: {
		env: ENV_OPTION,
		'read-all': { type: 'boolean', default: false },
		'catch-up': { type: 'boolean', default: false },
		confirm: { type: 'boolean', default: false },
	},
});

const { projectId, storageBucket } = await readEnvironment(options.env);

initializeApp({ credential: applicationDefault(), projectId, storageBucket });

const db = getFirestore();
const bucket = getStorage().bucket();
const catalog = await db
	.collection(SYNC_COLLECTION)
	.doc(CATALOG_SYNC_DOCUMENT)
	.get();

const read = {
	readAll: options['read-all'],
	catchUp: options['catch-up'] ? Infinity : undefined,
};

/** Reads the feature, or says in one line what to do about it and stops. */
async function feature(featureKey, { whole = false } = {}) {
	try {
		return await readFeatureDocuments(db, bucket, featureKey, catalog, {
			...read,
			// These two never have a bundle: read them whole, on purpose.
			readAll: read.readAll || whole,
		});
	} catch (error) {
		console.error(error.message);
		process.exit(1);
	}
}

const genres = await db.collection('genre').get();
const taxonomy = new Map();

for (const genre of genres.docs) {
	taxonomy.set(genre.id, genre.id);

	if (genre.get('name')) {
		taxonomy.set(genre.get('name'), genre.id);
	}
}

const [
	artists,
	albums,
	releases,
	tracks,
	contributions,
	memberships,
	musicians,
] = [
	await feature('artist'),
	await feature('album'),
	await feature('release', { whole: true }),
	await feature('track'),
	await feature('contribution'),
	await feature('membership'),
	await feature('musician', { whole: true }),
];

const unknownGenres = new Map();

/** The slug of the first name the taxonomy knows, as a list of one. */
function slugsOf(...names) {
	for (const name of names) {
		if (typeof name !== 'string' || !name) continue;

		const slug = taxonomy.get(name);

		if (slug) return [slug];

		unknownGenres.set(name, (unknownGenres.get(name) ?? 0) + 1);
	}

	return [];
}

const idOf = (path) => path.split('/').pop();
const text = (value) => (typeof value === 'string' && value ? value : null);

const artistGenre = new Map();

for (const [path, artist] of artists.documents) {
	artistGenre.set(idOf(path), artist.genre);
}

/** Album slugs by path, and by uid (the one under an artist wins). */
const albumSlugsByPath = new Map();
const albumSlugsByUid = new Map();

for (const [path, album] of albums.documents) {
	const segments = path.split('/');
	const nested = segments[0] === 'artist' && segments.length === 4;
	const artistUid = nested ? segments[1] : text(album.artist?.uid);
	const slugs = slugsOf(album.genre, artistGenre.get(artistUid));
	const uid = text(album.uid) ?? idOf(path);

	albumSlugsByPath.set(path, slugs);

	if (nested || !albumSlugsByUid.has(uid)) {
		albumSlugsByUid.set(uid, slugs);
	}
}

const wanted = new Map();
const want = (feature, path, slugs) => wanted.set(path, { feature, slugs });

for (const [path, artist] of artists.documents) {
	want('artist', path, slugsOf(artist.genre));
}

for (const path of albums.documents.keys()) {
	want('album', path, albumSlugsByPath.get(path));
}

for (const [path, release] of releases.documents) {
	const segments = path.split('/');
	// artist/{a}/album/{b}/release/{r}: the album is the parent.
	const albumPath =
		segments.length === 6 ? segments.slice(0, 4).join('/') : null;
	const slugs =
		(albumPath && albumSlugsByPath.get(albumPath)) ??
		albumSlugsByUid.get(text(release.album?.uid)) ??
		[];

	want('release', path, slugs);
}

for (const [path, track] of tracks.documents) {
	want('track', path, albumSlugsByUid.get(text(track.albumUid)) ?? []);
}

const musicianSlugs = new Map();
const credit = (musicianUid, slugs) => {
	if (!musicianUid) return;

	const set = musicianSlugs.get(musicianUid) ?? new Set();

	slugs.forEach((slug) => set.add(slug));
	musicianSlugs.set(musicianUid, set);
};

for (const [path, contribution] of contributions.documents) {
	const slugs = albumSlugsByUid.get(text(contribution.albumUid)) ?? [];

	want('contribution', path, slugs);
	credit(text(contribution.musicianUid), slugs);
}

for (const [path, membership] of memberships.documents) {
	const slugs = slugsOf(artistGenre.get(text(membership.artistUid)));

	want('membership', path, slugs);
	credit(text(membership.musicianUid), slugs);
}

for (const path of musicians.documents.keys()) {
	want('musician', path, [...(musicianSlugs.get(idOf(path)) ?? [])].sort());
}

const all = {
	artist: artists,
	album: albums,
	release: releases,
	track: tracks,
	contribution: contributions,
	membership: memberships,
	musician: musicians,
};

const same = (stored, slugs) =>
	Array.isArray(stored) &&
	stored.length === slugs.length &&
	[...stored]
		.sort()
		.every((slug, index) => slug === [...slugs].sort()[index]);

const pending = [];
const perFeature = {};

for (const [path, { feature, slugs }] of wanted) {
	const stored = all[feature].documents.get(path)?.[FIELD];
	const counts = (perFeature[feature] ??= {
		documents: 0,
		written: 0,
		empty: 0,
	});

	counts.documents += 1;

	if (!slugs.length) counts.empty += 1;

	if (same(stored, slugs)) continue;

	counts.written += 1;
	pending.push({ ref: db.doc(path), data: { [FIELD]: slugs } });
}

const reads =
	1 +
	genres.size +
	Object.values(all).reduce((sum, { reads }) => sum + reads, 0);

console.log(`${projectId}: ${genres.size} genres, ${reads} document read(s)`);

for (const [feature, { documents, written, empty }] of Object.entries(
	perFeature
)) {
	console.log(
		`  ${feature.padEnd(12)} ${String(documents).padStart(6)} documents, ` +
			`${String(written).padStart(6)} to write, ${empty} without a genre ` +
			`(${all[feature].source})`
	);
}

if (unknownGenres.size) {
	console.log('\n  genre names the taxonomy does not know:');
	[...unknownGenres]
		.sort((a, b) => b[1] - a[1])
		.slice(0, 10)
		.forEach(([name, count]) => console.log(`    ${name} (${count})`));
}

if (!options.confirm) {
	console.log('\nDRY RUN — add --confirm to write');
	process.exit(0);
}

if (!pending.length) {
	console.log('\nnothing to write');
	process.exit(0);
}

await writeServerOnlyFields(db, pending, (written, total) =>
	console.log(`  written ${written}/${total}`)
);
console.log('done — no stamp, the clients download nothing again');
