import { DOCUMENT, inject } from '@angular/core';
import { NavigationError } from '@angular/router';

/** Where the last reload for a missing chunk is remembered, for this tab. */
export const STALE_CHUNK_RELOAD_KEY = 'mc-stale-chunk-reload';

/** A second failure this soon after a reload is not a stale tab: stop. */
export const STALE_CHUNK_RELOAD_WINDOW_MS = 10_000;

/**
 * Whether the navigation failed because a page's code could not be loaded.
 *
 * Each lazy page is a file named after the build that made it. Hosting serves
 * only the files of the release it has now, and rewrites every other path to
 * index.html — so a tab left open across a release asks for a file that is no
 * longer there, gets the home page as text instead, and the page never
 * arrives. The browsers word it differently; webpack calls it ChunkLoadError.
 */
export function isChunkLoadError(error: unknown): boolean {
	const { name, message } = (error ?? {}) as {
		name?: string;
		message?: string;
	};

	return (
		name === 'ChunkLoadError' ||
		/Loading (CSS )?chunk [\w-]+ failed/i.test(message ?? '') ||
		/dynamically imported module|Importing a module script failed/i.test(
			message ?? ''
		)
	);
}

/**
 * The router's navigation-error handler (`withNavigationErrorHandler`): a
 * page whose code is gone is loaded the long way, as a full page load of the
 * address that was asked for. That load brings the current release, and the
 * page opens as if it had been tapped in a fresh tab.
 *
 * Without it nothing happened at all: the tap was swallowed, and so was every
 * tap after it, until the collector thought to reload the tab themselves.
 *
 * Not offline — a reload there only trades the page for the browser's own
 * error — and not twice in a row: if the fresh load fails the same way, the
 * fault is somewhere a reload does not reach, and reloading again would loop.
 */
export function recoverFromStaleChunk(event: NavigationError): void {
	const view = inject(DOCUMENT).defaultView;

	if (!view || !isChunkLoadError(event.error) || !view.navigator.onLine) {
		return;
	}

	const now = Date.now();
	const last = Number(readStorage(view, STALE_CHUNK_RELOAD_KEY) ?? 0);

	if (now - last < STALE_CHUNK_RELOAD_WINDOW_MS) {
		return;
	}

	writeStorage(view, STALE_CHUNK_RELOAD_KEY, String(now));
	view.location.assign(event.url);
}

/** Storage is a convenience: where it is blocked, the guard just forgets. */
function readStorage(view: Window, key: string): string | null {
	try {
		return view.sessionStorage.getItem(key);
	} catch {
		return null;
	}
}

function writeStorage(view: Window, key: string, value: string): void {
	try {
		view.sessionStorage.setItem(key, value);
	} catch {
		// Without storage the guard cannot remember; one reload still helps.
	}
}
