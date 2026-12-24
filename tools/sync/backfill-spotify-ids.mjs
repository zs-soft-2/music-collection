#!/usr/bin/env node
/**
 * Fills in the Spotify ids the catalog is missing: `spotifyAlbumId` on the
 * albums and `spotifyTrackId` on their tracks (#122).
 *
 *   SPOTIFY_CLIENT_ID=… SPOTIFY_CLIENT_SECRET=… \
 *   node tools/sync/backfill-spotify-ids.mjs [--env dev|prod]
 *     [--collector <uid>] [--artist <name>] [--album <title>] [--limit <n>]
 *     [--no-tracks]
 *     [--report <file.json>] [--read-all] [--catch-up] [--confirm]
 *
 * Both ids are otherwise typed in by hand on the admin pages, one record at
 * a time, and the players have nothing to play for a record without them.
 * This asks Spotify's search for every album that has none, and writes the
 * id only where the answer is beyond doubt: the same title by the same
 * artist. A near miss — a live album for the studio one, "Part II" for
 * "Part I" — is listed for a person to look at and is never written.
 *
 * An id that is already there is never overwritten: the one somebody typed
 * in beats the one a search guessed. So a run can be stopped and started
 * again, and each one picks up where the last one got to.
 *
 * The deciding is not done here but in `apps/functions/src/spotify-match.ts`
 * and `spotify-client.ts`, which are tested there. They are loaded as they
 * are, by Node's type stripping, so this needs Node 22.18 or newer.
 *
 * Which albums:
 *   --collector <uid>  only the albums that collector owns a copy of
 *   --artist <name>    only that artist's albums
 *   --album <title>    only the albums with that title (with --artist: one
 *                      artist's album); every album that matches is listed
 *   --limit <n>        at most n albums a run (default 200; 0 for no limit)
 * Spotify counts the requests of an app, and a whole catalog is tens of
 * thousands of them — which is why there is a limit, and why the sensible
 * first run is one collector's shelf.
 *
 * The Spotify app is the one from developer.spotify.com/dashboard; no user
 * signs in (Client Credentials). Its id and secret come from the
 * environment and are written nowhere.
 *
 * Albums and tracks are read from their published bundles (`bundle-reader`),
 * so a run costs a handful of document reads — see
 * `backfill-album-has-tracks.mjs` for what `--read-all` and `--catch-up`
 * do. A collector's shelf is a read per copy.
 *
 * Without --confirm it asks Spotify and prints what it would write. Needs
 * Firebase Admin credentials (GOOGLE_APPLICATION_CREDENTIALS or `gcloud auth
 * application-default login`).
 */

import { writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

import { readFeatureDocuments } from './bundle-reader.mjs';
import {
	CATALOG_SYNC_DOCUMENT,
	SYNC_COLLECTION,
	stamp,
	touchCatalog,
} from './catalog-sync.mjs';
import { ENV_OPTION, readEnvironment } from './environment.mjs';

/** Firestore takes at most 500 writes in one batch. */
const BATCH_SIZE = 400;

const { values: options } = parseArgs({
	options: {
		env: ENV_OPTION,
		collector: { type: 'string' },
		artist: { type: 'string' },
		album: { type: 'string' },
		limit: { type: 'string', default: '200' },
		'no-tracks': { type: 'boolean', default: false },
		report: { type: 'string' },
		'read-all': { type: 'boolean', default: false },
		'catch-up': { type: 'boolean', default: false },
		confirm: { type: 'boolean', default: false },
	},
});

const limit = Number(options.limit);

if (!Number.isInteger(limit) || limit < 0) {
	console.error(`--limit wants a whole number, not "${options.limit}"`);
	process.exit(1);
}

const clientId = process.env.SPOTIFY_CLIENT_ID;
const clientSecret = process.env.SPOTIFY_CLIENT_SECRET;

if (!clientId || !clientSecret) {
	console.error(
		'Set SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET to the id and secret ' +
			'of a Spotify app (developer.spotify.com/dashboard).'
	);
	process.exit(1);
}

/** The tested halves, loaded from source; says so when Node cannot. */
async function load(file) {
	try {
		return await import(`../../apps/functions/src/${file}`);
	} catch (error) {
		if (error.code === 'ERR_UNKNOWN_FILE_EXTENSION') {
			console.error(
				`This script loads ${file} as TypeScript, which needs Node 22.18 ` +
					`or newer (this is ${process.version}).`
			);
			process.exit(1);
		}

		throw error;
	}
}

const { albumYear, backfillSpotifyIds, normalizeTitle } =
	await load('spotify-match.ts');
const { createSpotifyClient } = await load('spotify-client.ts');

const { projectId, storageBucket } = await readEnvironment(options.env);

initializeApp({ credential: applicationDefault(), projectId, storageBucket });

const db = getFirestore();
const bucket = getStorage().bucket();
// The one read every run pays: where the bundles are and how old they are.
const catalog = await db
	.collection(SYNC_COLLECTION)
	.doc(CATALOG_SYNC_DOCUMENT)
	.get();

const read = {
	readAll: options['read-all'],
	catchUp: options['catch-up'] ? Infinity : undefined,
};
/** Reads the feature, or says in one line what to do about it and stops. */
async function feature(featureKey) {
	try {
		return await readFeatureDocuments(
			db,
			bucket,
			featureKey,
			catalog,
			read
		);
	} catch (error) {
		console.error(error.message);
		process.exit(1);
	}
}

const uidOf = (path) => path.split('/').pop();
const idOrNull = (value) =>
	typeof value === 'string' && value.trim() ? value.trim() : null;

const tracks = await feature('track');
const albums = await feature('album');
/** The albums' own tracks; what one pressing added is that pressing's. */
const tracksOf = new Map();

for (const [path, track] of tracks.documents) {
	if (!track.albumUid || track.releaseUid) continue;

	tracksOf.set(track.albumUid, [
		...(tracksOf.get(track.albumUid) ?? []),
		{
			path,
			uid: uidOf(path),
			name: String(track.name ?? ''),
			index: Number(track.index) || 0,
			durationSec:
				typeof track.durationSec === 'number'
					? track.durationSec
					: null,
			spotifyTrackId: idOrNull(track.spotifyTrackId),
		},
	]);
}

/** The albums the collector owns a copy of, or null for all of them. */
let owned = null;
let shelfReads = 0;

if (options.collector) {
	const shelf = await db
		.collection('user')
		.doc(options.collector)
		.collection('collection-item')
		.get();

	shelfReads = shelf.size;
	owned = new Set();
	shelf.forEach((item) => {
		const albumUid = item.get('release.album.uid');

		if (albumUid) owned.add(albumUid);
	});

	if (!owned.size) {
		console.error(
			`${projectId}: collector ${options.collector} has no copies ` +
				'(is the uid right, and the environment?)'
		);
		process.exit(1);
	}
}

const withTracks = !options['no-tracks'];
const artist = options.artist ? normalizeTitle(options.artist) : null;
const albumTitle = options.album ? normalizeTitle(options.album) : null;
const wanted = [...albums.documents]
	.map(([path, album]) => ({
		path,
		name: String(album.name ?? ''),
		artist: String(album.artist?.name ?? ''),
		year: albumYear(album.year),
		spotifyAlbumId: idOrNull(album.spotifyAlbumId),
		tracks: (tracksOf.get(uidOf(path)) ?? []).sort(
			(a, b) => a.index - b.index
		),
	}))
	.filter(
		(album) =>
			album.name &&
			album.artist &&
			(!owned || owned.has(uidOf(album.path))) &&
			(!artist || normalizeTitle(album.artist) === artist) &&
			(!albumTitle || normalizeTitle(album.name) === albumTitle)
	)
	.sort(
		(a, b) =>
			a.artist.localeCompare(b.artist) || a.name.localeCompare(b.name)
	);
// The same test the backfill applies, here so that the limit counts work
// to be done and not albums that are already complete.
if ((artist || albumTitle) && !wanted.length) {
	console.error(
		`${projectId}: no album matches ` +
			[
				options.artist && `artist "${options.artist}"`,
				options.album && `title "${options.album}"`,
			]
				.filter(Boolean)
				.join(' and ') +
			' (check the spelling and the environment)'
	);
	process.exit(1);
}

const pending = wanted.filter(
	(album) =>
		!album.spotifyAlbumId ||
		(withTracks && album.tracks.some((track) => !track.spotifyTrackId))
);
const batch = limit ? pending.slice(0, limit) : pending;

console.log(
	`${projectId}: ${albums.documents.size} albums (${albums.source}), ` +
		`${tracks.documents.size} tracks (${tracks.source})\n` +
		`  ${1 + albums.reads + tracks.reads + shelfReads} document read(s) to work it out\n` +
		`  ${wanted.length} albums in scope, ${wanted.length - pending.length} of them complete\n` +
		`  ${batch.length} to ask Spotify about` +
		(batch.length < pending.length
			? ` (${pending.length - batch.length} more left for the next run)`
			: '')
);

if (!batch.length) {
	console.log('\nnothing to do');
	process.exit(0);
}

const spotify = createSpotifyClient({
	clientId,
	clientSecret,
	fetch,
	sleep: (ms) => {
		console.log(`  Spotify asks for a pause: ${Math.ceil(ms / 1000)} s`);

		return new Promise((resolve) => setTimeout(resolve, ms));
	},
});

async function commit(writes) {
	for (let from = 0; from < writes.length; from += BATCH_SIZE) {
		const firestoreBatch = db.batch();

		writes
			.slice(from, from + BATCH_SIZE)
			.forEach(({ path, data }) =>
				firestoreBatch.update(db.doc(path), stamp(data))
			);

		await firestoreBatch.commit();
		console.log(
			`  written ${Math.min(from + BATCH_SIZE, writes.length)}/${writes.length}`
		);
	}

	const touched = [
		...new Set(
			writes.map(({ data }) =>
				'spotifyAlbumId' in data ? 'album' : 'track'
			)
		),
	];

	await touchCatalog(db, touched);
	console.log(`${touched.join(', ')} touched`);
}

const report = await backfillSpotifyIds({
	albums: batch,
	spotify,
	confirm: options.confirm,
	commit,
	withTracks,
	onAlbum: (album, done, total) => {
		if (done % 25 === 0 || done === total) {
			console.log(`  asked ${done}/${total}`);
		}
	},
});

const albumWrites = report.matched.length;
const trackWrites = report.writes.length - albumWrites;

console.log(
	`\n  ${albumWrites} album id(s) and ${trackWrites} track id(s) ` +
		`${report.committed ? 'written' : 'to be written'}\n` +
		`  ${report.unsure.length} album(s) need a person to look\n` +
		`  ${report.unmatched.length} album(s) Spotify does not seem to have\n` +
		`  ${report.unmatchedTracks} track(s) found no pair on their album`
);

if (report.unsure.length) {
	console.log('\n  to look at (ours → the closest on Spotify):');
	report.unsure
		.slice(0, 20)
		.forEach(({ artist, name, candidate, score }) =>
			console.log(
				`    ${artist} — ${name} → ${candidate.artists.join(', ')} — ` +
					`${candidate.name} (${score}) ` +
					`https://open.spotify.com/album/${candidate.id}`
			)
		);

	if (report.unsure.length > 20) {
		console.log(
			`    … and ${report.unsure.length - 20} more` +
				(options.report ? '' : ' (--report <file> writes all of them)')
		);
	}
}

if (options.report) {
	await writeFile(
		options.report,
		JSON.stringify(
			{
				projectId,
				committed: report.committed,
				matched: report.matched,
				unsure: report.unsure,
				unmatched: report.unmatched,
				unmatchedTracks: report.unmatchedTracks,
				stoppedBy: report.stoppedBy,
			},
			null,
			'\t'
		)
	);
	console.log(`\nreport written to ${options.report}`);
}

if (report.stoppedBy) {
	console.error(
		`\nstopped early: ${report.stoppedBy}\n` +
			'what was found until then is ' +
			(report.committed ? 'written' : 'listed above') +
			'; run it again to go on from here'
	);
}

if (!options.confirm) {
	console.log('\nDRY RUN — add --confirm to write');
}

process.exit(report.stoppedBy ? 1 : 0);
