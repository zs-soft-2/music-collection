/**
 * A `genreSlugs` mező karbantartása (#156, ADR-008). A logika a
 * `genre-slugs.ts`-ben él; itt csak az dől el, melyik írás kér újraszámolást.
 *
 * Hat trigger: az előadó, az alatta élő album és kiadás, valamint a szám, a
 * közreműködés és a tagság gyökérkollekciója. A gyökérbeli `album` és
 * `release` 2022-es maradék, oda semmi nem ír; azt a visszatöltő script
 * (`tools/sync/backfill-genre-slugs.mjs`) kezeli. A zenésznek nincs saját
 * triggere: a műfaja a tagságaiból és a közreműködéseiből jön, azok írása
 * számolja újra.
 *
 * A CPU-keret (europe-west4, 20 vCPU) miatt egy trigger legfeljebb három
 * példányban fut: egy előadó műfajváltása sok gyerek-írással jár, de azok a
 * saját triggerükön olvasás nélkül megállnak (`needsGenreSlugs`).
 */

import { logger } from 'firebase-functions/v2';
import {
	Change,
	DocumentSnapshot,
	FirestoreEvent,
	onDocumentWritten,
} from 'firebase-functions/v2/firestore';

import { database } from './functions-runtime';
import { GenreSlugSync, needsGenreSlugs } from './genre-slugs';

const OPTIONS = { maxInstances: 3, timeoutSeconds: 300 };

type WriteEvent = FirestoreEvent<Change<DocumentSnapshot> | undefined>;

function changed(
	event: WriteEvent,
	inputs: readonly string[]
): DocumentSnapshot | null {
	const change = event.data;

	return change &&
		needsGenreSlugs(change.before.data(), change.after.data(), inputs)
		? change.after
		: null;
}

function report(path: string, written: number): void {
	if (written) {
		logger.info(`genreSlugs (${path}): ${written} dokumentum frissült`);
	}
}

export const genreSlugsOnArtistWrite = onDocumentWritten(
	{ document: 'artist/{artistId}', ...OPTIONS },
	async (event) => {
		const artist = changed(event, ['genre']);

		if (artist) {
			report(
				artist.ref.path,
				await new GenreSlugSync(database()).artistWritten(artist)
			);
		}
	}
);

export const genreSlugsOnAlbumWrite = onDocumentWritten(
	{ document: 'artist/{artistId}/album/{albumId}', ...OPTIONS },
	async (event) => {
		const album = changed(event, ['genre', 'artist.uid', 'uid']);

		if (album) {
			report(
				album.ref.path,
				await new GenreSlugSync(database()).albumWritten(album)
			);
		}
	}
);

export const genreSlugsOnReleaseWrite = onDocumentWritten(
	{
		document: 'artist/{artistId}/album/{albumId}/release/{releaseId}',
		...OPTIONS,
	},
	async (event) => {
		const release = changed(event, ['album.uid']);

		if (release) {
			report(
				release.ref.path,
				await new GenreSlugSync(database()).releaseWritten(release)
			);
		}
	}
);

export const genreSlugsOnTrackWrite = onDocumentWritten(
	{ document: 'track/{trackId}', ...OPTIONS },
	async (event) => {
		const track = changed(event, ['albumUid']);

		if (track) {
			report(
				track.ref.path,
				await new GenreSlugSync(database()).trackWritten(track)
			);
		}
	}
);

/**
 * A közreműködés és a tagság törlése is számít: a zenész elveszítheti vele
 * a műfaját.
 */
function linkChanged(
	event: WriteEvent,
	inputs: readonly string[]
): Change<DocumentSnapshot> | null {
	const change = event.data;

	return change &&
		((change.before.exists && !change.after.exists) ||
			needsGenreSlugs(change.before.data(), change.after.data(), inputs))
		? change
		: null;
}

export const genreSlugsOnContributionWrite = onDocumentWritten(
	{ document: 'contribution/{contributionId}', ...OPTIONS },
	async (event) => {
		const change = linkChanged(event, ['albumUid', 'musicianUid']);

		if (!change) {
			return;
		}

		report(
			change.after.ref.path,
			await new GenreSlugSync(database()).contributionWritten(
				change.before.data(),
				change.after.exists ? change.after : null
			)
		);
	}
);

export const genreSlugsOnMembershipWrite = onDocumentWritten(
	{ document: 'membership/{membershipId}', ...OPTIONS },
	async (event) => {
		const change = linkChanged(event, ['artistUid', 'musicianUid']);

		if (!change) {
			return;
		}

		report(
			change.after.ref.path,
			await new GenreSlugSync(database()).membershipWritten(
				change.before.data(),
				change.after.exists ? change.after : null
			)
		);
	}
);
