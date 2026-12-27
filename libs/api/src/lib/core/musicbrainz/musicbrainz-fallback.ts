import { Observable, catchError, map, of } from 'rxjs';

/**
 * No source had an answer, and MusicBrainz never gave one: it was down,
 * busy, or refused the browser. Saying "not found" then would be wrong —
 * the album may well be there — so the form tells the admin to try later.
 */
export class MusicBrainzUnavailableError extends Error {
	public override readonly name = 'MusicBrainzUnavailableError';

	public constructor(public readonly reason?: unknown) {
		super('MusicBrainz could not be reached.');
	}
}

/** What MusicBrainz said, or the empty value when it said nothing at all. */
export interface MusicBrainzAnswer<T> {
	value: T;
	/** True when the request failed rather than found nothing. */
	failed: boolean;
	reason?: unknown;
}

/**
 * MusicBrainz's answer, with a failure turned into the empty value: the
 * fallback source is asked either way. A MusicBrainz that cannot be reached
 * used to end the whole load, and Discogs — which goes through our own
 * server and was there all along — was never asked.
 */
export function tryMusicBrainz<T>(
	source$: Observable<T>,
	empty: T
): Observable<MusicBrainzAnswer<T>> {
	return source$.pipe(
		map((value) => ({ value, failed: false })),
		catchError((reason: unknown) => {
			console.warn('MusicBrainz request failed', reason);

			return of({ value: empty, failed: true, reason });
		})
	);
}

/**
 * The load's result after the fallback: when it is empty and MusicBrainz
 * failed, the load ends with `MusicBrainzUnavailableError` instead of an
 * empty answer the form would report as "not found".
 */
export function settleMusicBrainzFallback<T>(
	answer: MusicBrainzAnswer<unknown>,
	result: T,
	isEmpty: (result: T) => boolean
): T {
	if (answer.failed && isEmpty(result)) {
		throw new MusicBrainzUnavailableError(answer.reason);
	}

	return result;
}

/** A load's message for the form: a translation key and its parameters. */
export interface ExternalLoadMessage {
	key: string;
	params?: Record<string, string>;
}

/** Said when MusicBrainz was down and the fallback had nothing either. */
export const MUSICBRAINZ_UNAVAILABLE_KEY =
	'ui.externalLoad.musicbrainz-unavailable';

/**
 * The message of a failed load: MusicBrainz being out of reach has its own,
 * which tells the admin to try again later; anything else is the form's
 * own "the load failed".
 */
export function externalLoadFailure(
	error: unknown,
	failedKey: string
): ExternalLoadMessage {
	return {
		key:
			error instanceof MusicBrainzUnavailableError
				? MUSICBRAINZ_UNAVAILABLE_KEY
				: failedKey,
	};
}
