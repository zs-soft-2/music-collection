#!/usr/bin/env node
/**
 * Moves the tracks' YouTube Music ids out of their public video field (#145).
 *
 *   YOUTUBE_API_KEY=… \
 *   node tools/sync/backfill-youtube-music-ids.mjs [--env dev|prod]
 *     [--artist <name>] [--album <title>]
 *     [--report <file.json>] [--read-all] [--catch-up] [--confirm]
 *
 * Since #138 the album form's pairing wrote the YouTube Music track into
 * `youtubeVideoId`, the field of the track's public video. #145 gave the
 * YouTube Music id a field of its own, `youtubeMusicVideoId`; this moves the
 * values written so far. A value moves when its video's description is a
 * YouTube Music track of the track's own album (ADR-007): `Provided to
 * YouTube by …`, `<title> · <artist>`, then the album line, which names this
 * album, with the album's artist among the credits. A clip, a live video or a
 * track of another album stays a public video. A track whose YouTube Music
 * id is already filled is left alone, and so is a release-bound track
 * (`releaseUid`): the pairing never pairs one either, and its video is not
 * read.
 *
 * The deciding is not done here but in `youtubeMusicMoves`
 * (`apps/functions/src/youtube-match.ts`), tested there, and the videos are
 * read with the functions' own client (`youtube-client.ts`). Both are loaded
 * as they are through `functions-source.mjs`, so this needs Node 22.18 or
 * newer.
 *
 * Which albums:
 *   --artist <name>    only that artist's albums
 *   --album <title>    only the albums with that title
 *
 * The key is the YouTube Data API key of the project, taken from the
 * environment and written nowhere, for example:
 *   YOUTUBE_API_KEY="$(gcloud secrets versions access latest \
 *     --secret=YOUTUBE_API_KEY --project <project>)" node …
 * `videos.list` costs 1 unit per 50 videos; the run prints what it used.
 *
 * Albums and tracks are read from their published bundles (`bundle-reader`),
 * so a run costs a handful of document reads — see
 * `backfill-album-has-tracks.mjs` for what `--read-all` and `--catch-up` do.
 *
 * Without --confirm it asks YouTube and prints what it would move. With it,
 * the moves are written in one transaction per chunk: each track is read
 * again, and moved — `youtubeMusicVideoId` set, `youtubeVideoId` emptied,
 * stamped — only if it still holds the public video the decision was made on
 * and no YouTube Music id (`stillMovable`, `youtube-music-recheck.mjs`). The
 * rest is counted as changed since. The track feature is touched once. All
 * YouTube calls are done before the first write, so a failed call writes
 * nothing. Needs Firebase Admin credentials (GOOGLE_APPLICATION_CREDENTIALS
 * or `gcloud auth application-default login`).
 */

import { readFile, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';

import { readFeatureDocuments } from './bundle-reader.mjs';
import { stillMovable } from './youtube-music-recheck.mjs';
import {
	CATALOG_SYNC_DOCUMENT,
	SYNC_COLLECTION,
	stamp,
	touchCatalog,
} from './catalog-sync.mjs';
import { ENV_OPTION, readEnvironment } from './environment.mjs';
import { loadFunctionsSource } from './functions-source.mjs';

/** Firestore takes at most 500 writes in one batch. */
const BATCH_SIZE = 400;
/** `videos.list` takes 50 ids a call, for 1 unit. */
const VIDEOS_PER_CALL = 50;

const USAGE = `Usage:
  YOUTUBE_API_KEY=… node tools/sync/backfill-youtube-music-ids.mjs [--env dev|prod]
    [--artist <name>] [--album <title>]
    [--report <file.json>] [--read-all] [--catch-up] [--confirm]`;

const { values: options } = parseArgs({
	options: {
		env: ENV_OPTION,
		artist: { type: 'string' },
		album: { type: 'string' },
		report: { type: 'string' },
		'read-all': { type: 'boolean', default: false },
		'catch-up': { type: 'boolean', default: false },
		confirm: { type: 'boolean', default: false },
		help: { type: 'boolean', default: false },
	},
});

if (options.help) {
	console.log(USAGE);
	process.exit(0);
}

const apiKey = process.env.YOUTUBE_API_KEY?.trim();

if (!apiKey) {
	console.error(
		'Set YOUTUBE_API_KEY to the YouTube Data API key of the project ' +
			'(Secret Manager: YOUTUBE_API_KEY).'
	);
	process.exit(1);
}

const { youtubeMusicMoves } = await loadFunctionsSource('youtube-match.ts');
const { createYoutubeClient } = await loadFunctionsSource('youtube-client.ts');
const { normalizeTitle } = await loadFunctionsSource('spotify-match.ts');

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

const sameName = (a, b) => !b || normalizeTitle(a) === normalizeTitle(b);
const albumList = [...albums.documents]
	.map(([path, album]) => ({
		uid: uidOf(path),
		name: String(album.name ?? ''),
		artist: String(album.artist?.name ?? ''),
	}))
	.filter(
		(album) =>
			sameName(album.artist, options.artist) &&
			sameName(album.name, options.album)
	);

if ((options.artist || options.album) && !albumList.length) {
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

const inScope = new Set(albumList.map((album) => album.uid));
const pathOf = new Map();
const inputs = [];

for (const [path, track] of tracks.documents) {
	const youtubeVideoId = idOrNull(track.youtubeVideoId);

	if (!youtubeVideoId) continue;
	if ((options.artist || options.album) && !inScope.has(track.albumUid)) {
		continue;
	}

	const uid = uidOf(path);

	pathOf.set(uid, { path, name: String(track.name ?? '') });
	inputs.push({
		uid,
		albumUid: String(track.albumUid ?? ''),
		releaseUid: idOrNull(track.releaseUid),
		youtubeVideoId,
		youtubeMusicVideoId: idOrNull(track.youtubeMusicVideoId),
	});
}

// A release-bound track stays whatever its video is, so its video is not read.
const ids = [
	...new Set(
		inputs
			.filter((input) => !input.releaseUid)
			.map((input) => input.youtubeVideoId)
	),
];
const calls = Math.ceil(ids.length / VIDEOS_PER_CALL);

console.log(
	`${projectId}: ${albums.documents.size} albums (${albums.source}), ` +
		`${tracks.documents.size} tracks (${tracks.source})\n` +
		`  ${1 + albums.reads + tracks.reads} document read(s) to work it out\n` +
		`  ${inputs.length} track(s) with a public video, ${ids.length} distinct video(s)`
);

if (!inputs.length) {
	console.log('\nnothing to do');
	process.exit(0);
}

const youtube = createYoutubeClient({ apiKey, fetch });
let details;

try {
	details = await youtube.trackDetails(ids);
} catch (error) {
	// The client's message carries the status and YouTube's reason, never the
	// key or the address; anything else is named by its kind only.
	console.error(
		error?.name === 'YoutubeRequestError'
			? error.message
			: `The YouTube call failed (${error?.name ?? 'error'}${error?.cause?.code ? `, ${error.cause.code}` : ''}).`
	);
	console.error('Nothing was written.');
	process.exit(1);
}

const moves = youtubeMusicMoves(inputs, albumList, details);
const albumOf = new Map(albumList.map((album) => [album.uid, album]));
const albumUidOf = new Map(inputs.map((input) => [input.uid, input.albumUid]));
const byAlbum = new Map();

for (const move of moves) {
	const albumUid = albumUidOf.get(move.trackUid);

	byAlbum.set(albumUid, [...(byAlbum.get(albumUid) ?? []), move]);
}

const labelOf = (albumUid) => {
	const album = albumOf.get(albumUid);

	return album
		? `${album.artist} – ${album.name}`
		: `(unknown album ${albumUid})`;
};

for (const albumUid of [...byAlbum.keys()].sort((a, b) =>
	labelOf(a).localeCompare(labelOf(b))
)) {
	console.log(`\n${labelOf(albumUid)}`);

	for (const move of byAlbum.get(albumUid)) {
		console.log(
			`  ${move.decision === 'move' ? 'move' : 'stay'}  ${move.videoId}  ` +
				`${pathOf.get(move.trackUid)?.name ?? move.trackUid}  (${move.reason})`
		);
	}
}

const totals = {};

for (const move of moves) totals[move.reason] = (totals[move.reason] ?? 0) + 1;

const toMove = moves.filter((move) => move.decision === 'move');

console.log(
	'\n  ' +
		Object.entries(totals)
			.map(([reason, count]) => `${reason}: ${count}`)
			.join(', ') +
		`\n  YouTube: ${calls} videos.list call(s), ${calls} unit(s)`
);

if (options.report) {
	await writeFile(
		options.report,
		JSON.stringify(
			{
				projectId,
				confirmed: options.confirm,
				units: calls,
				totals,
				moves: moves.map((move) => ({
					...move,
					album: labelOf(albumUidOf.get(move.trackUid)),
					track: pathOf.get(move.trackUid)?.name ?? null,
				})),
			},
			null,
			2
		)
	);
	console.log(`  report: ${options.report}`);
}

if (!options.confirm) {
	console.log(
		`\n  ${toMove.length} to move\nDRY RUN — add --confirm to write`
	);
	process.exit(0);
}

const changedSince = [];
let written = 0;

for (let from = 0; from < toMove.length; from += BATCH_SIZE) {
	const chunk = toMove.slice(from, from + BATCH_SIZE);
	const refs = chunk.map((move) => db.doc(pathOf.get(move.trackUid).path));

	// The transaction may run more than once; only its last run counts.
	const outcome = await db.runTransaction(async (transaction) => {
		const snapshots = await transaction.getAll(...refs);
		const result = { moved: 0, skipped: [] };

		chunk.forEach((move, index) => {
			const snapshot = snapshots[index];

			if (
				!stillMovable(snapshot.exists ? snapshot.data() : undefined, {
					videoId: move.videoId,
					albumUid: albumUidOf.get(move.trackUid),
				})
			) {
				result.skipped.push(move);
				return;
			}

			transaction.update(
				refs[index],
				stamp({
					youtubeMusicVideoId: move.videoId,
					youtubeVideoId: null,
				})
			);
			result.moved += 1;
		});

		return result;
	});

	written += outcome.moved;
	changedSince.push(...outcome.skipped);
	console.log(
		`  written ${written}, changed since the run: ${changedSince.length} ` +
			`(${Math.min(from + BATCH_SIZE, toMove.length)}/${toMove.length} checked)`
	);
}

for (const move of changedSince) {
	console.log(
		`  changed since  ${move.videoId}  ` +
			`${pathOf.get(move.trackUid)?.name ?? move.trackUid}  (left alone)`
	);
}

if (options.report && changedSince.length) {
	const report = JSON.parse(await readFile(options.report, 'utf8'));

	report.changedSince = changedSince.map((move) => move.trackUid);
	await writeFile(options.report, JSON.stringify(report, null, 2));
}

if (written) {
	await touchCatalog(db, ['track']);
	console.log('track touched');
} else {
	console.log('\n  nothing to move');
}
