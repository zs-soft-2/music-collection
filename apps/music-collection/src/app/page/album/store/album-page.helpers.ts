import { Observable, filter, tap } from 'rxjs';

import type { Signal } from '@angular/core';
import type { AlbumEntity, CollectionItemEntity } from '@music-collection/api';
import type { Translator } from '@music-collection/core/i18n';
import { WritableStateSource, patchState } from '@ngrx/signals';

import { CopySerialTakenError } from '../../../data/copy-serial';
import { PreparedPhoto, scanQuotaMessage } from '../../../data/photo-scan';

/** The album the page is open on, as the catalog has it. */
export function albumOf(
	albums: AlbumEntity[],
	albumId: string | null
): AlbumEntity | undefined {
	return albums.find((album) => album.uid === albumId);
}

/** A release is collected once: a copy of it is already owned. */
export function ownsRelease(
	ownedItems: CollectionItemEntity[],
	releaseId: string | undefined
): boolean {
	return (
		!!releaseId &&
		ownedItems.some((item) => item.release?.uid === releaseId)
	);
}

/** What the collector reads when the number is already spoken for. */
export function toSerialError(error: unknown, t: Translator): string {
	if (error instanceof CopySerialTakenError) {
		return error.conflict === 'mine'
			? t('page.collection-item.serial-mine')
			: t('page.collection-item.serial-theirs');
	}
	console.error(error);

	return t('page.collection-item.serial-check-failed');
}

/** What the collector reads when a request or a Discogs lookup fails. */
export function describeError(error: unknown, t: Translator): string {
	const code = (error as { code?: string })?.code ?? '';

	if (code.endsWith('resource-exhausted')) {
		return t('page.album.error-discogs-busy');
	}
	if (code.endsWith('not-found')) {
		return t('page.album.error-not-on-discogs');
	}
	if (code.endsWith('permission-denied')) {
		return t('page.album.error-not-allowed');
	}
	if (code.endsWith('unavailable')) {
		return t('page.album.error-discogs-unreachable');
	}
	return t('page.album.error-generic');
}

/**
 * What the collector reads when the photo scan fails. The source matters: a
 * busy photo reader is not an unreachable Discogs, and only one of the two
 * is worth retrying with the same picture.
 */
export function describeScanError(error: unknown, t: Translator): string {
	const { code = '', details } = (error ?? {}) as {
		code?: string;
		details?: { source?: string };
	};
	const quota = scanQuotaMessage(error, t);

	if (quota) {
		return quota;
	}
	if (details?.source === 'vision') {
		return code.endsWith('resource-exhausted')
			? t('page.album.error-reader-busy')
			: t('page.album.error-photo-unreadable');
	}

	return describeError(error, t);
}

type PhotoState = { photo: PreparedPhoto | null };
type PhotoHolder = WritableStateSource<PhotoState> & {
	photo: Signal<PreparedPhoto | null>;
};

/**
 * Holds on to the photo being scanned, releasing the preview of the one
 * before it — an object URL lives until it is revoked, and a collector who
 * photographs a shelf-full of records would leak one per record.
 */
export function keepPhoto(
	store: PhotoHolder,
	photo: PreparedPhoto | null
): void {
	const previous = store.photo();

	if (previous && previous !== photo) {
		URL.revokeObjectURL(previous.previewUrl);
	}

	patchState(store, { photo });
}

/** Selects a feature's entities and requests the list while it is empty. */
export function entities$<T>(
	select: () => Observable<T[]>,
	dispatchList: () => void
): Observable<T[]> {
	return select().pipe(
		tap((items) => {
			if (!items?.length) {
				dispatchList();
			}
		}),
		filter((items) => items?.length > 0)
	);
}
