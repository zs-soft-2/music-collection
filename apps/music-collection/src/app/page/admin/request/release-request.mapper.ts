import { CatalogLabeller, Translator } from '@music-collection/core/i18n';
import {
	ReleaseEntity,
	ReleaseRequest,
	ReleaseRequestStatus,
	User,
	discogsReleaseUrl,
} from '@music-collection/api';

import { formatCountry, toMediaFormat, toYear } from '../../../shared/music-ui';
import { requestStatusLabelKey } from './request-admin.mapper';

export type StatusFilter = ReleaseRequestStatus | 'all';

/** A catalog release of the album, to approve the request with. */
export interface CatalogReleaseOption {
	id: string;
	/** e.g. "Vinyl · Nuclear Blast · Germany · 2011". */
	label: string;
}

export interface ReleaseRequestRow {
	id: string;
	status: ReleaseRequestStatus;
	/** The status in the reader's language. */
	statusLabelKey: string;
	albumId: string;
	albumName: string;
	artistName: string | null;
	requesterName: string;
	/** e.g. "19 Sep 2026". */
	requestedOn: string;
	/** When it was asked, as the mixed list sorts on it. */
	createdAt: number;
	decidedOn: string | null;
	/** What the collector requested, e.g. "Vinyl, LP · Charm (CHARM 1) · UK". */
	summary: string;
	note: string | null;
	adminNote: string | null;
	discogsUrl: string | null;
	/** Can be approved by importing the Discogs release. */
	importable: boolean;
	/**
	 * The album is not in the catalog either — a record identified from a
	 * photo. Approving creates the album, and the artist when it is new too.
	 */
	newAlbum: boolean;
	catalogReleases: CatalogReleaseOption[];
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-GB', {
	day: 'numeric',
	month: 'short',
	year: 'numeric',
});

const formatDefault = (ms: number): string => DATE_FORMAT.format(new Date(ms));

function requesterName(userId: string, users: Map<string, User>): string {
	const user = users.get(userId);
	return user?.displayName || user?.email || userId;
}

function requestSummary(
	request: ReleaseRequest,
	translate?: Translator
): string {
	const pressing = request.pressing;
	const label = pressing?.label
		? pressing.catno
			? `${pressing.label} (${pressing.catno})`
			: pressing.label
		: null;
	const parts = [pressing?.format, label, pressing?.country, pressing?.year]
		.filter((part) => part !== null && part !== undefined && part !== '')
		.join(' · ');

	if (parts) {
		return parts;
	}
	if (request.discogsReleaseId) {
		return translate
			? translate('ui.releaseRequestRow.discogs-release', {
					id: request.discogsReleaseId,
				})
			: `Discogs release ${request.discogsReleaseId}`;
	}

	return translate
		? translate('ui.releaseRequestRow.described-pressing')
		: 'Described pressing';
}

export function toCatalogReleaseOption(
	release: ReleaseEntity,
	word: CatalogLabeller
): CatalogReleaseOption {
	return {
		id: release.uid,
		label: [
			word('media', toMediaFormat(release.media)),
			release.label?.name,
			formatCountry(release.country),
			toYear(release.date),
		]
			.filter(
				(part) => part !== null && part !== undefined && part !== ''
			)
			.join(' · '),
	};
}

export function toReleaseRequestRows(
	requests: ReleaseRequest[],
	users: User[],
	releases: ReleaseEntity[],
	word: CatalogLabeller,
	translate?: Translator,
	formatDate: (ms: number) => string = formatDefault
): ReleaseRequestRow[] {
	const usersById = new Map(users.map((user) => [user.uid, user]));
	const releasesByAlbum = new Map<string, CatalogReleaseOption[]>();

	for (const release of releases) {
		const albumId = release.album?.uid;
		if (albumId) {
			const options = releasesByAlbum.get(albumId) ?? [];
			options.push(toCatalogReleaseOption(release, word));
			releasesByAlbum.set(albumId, options);
		}
	}

	return requests.map((request) => ({
		id: request.uid,
		status: request.status,
		statusLabelKey: requestStatusLabelKey(request.status),
		albumId: request.album?.uid ?? '',
		albumName:
			request.album?.name ||
			(translate ? translate('catalog.unknownAlbum') : 'Unknown album'),
		artistName: request.album?.artistName ?? null,
		requesterName: requesterName(request.userId, usersById),
		requestedOn: request.createdAt ? formatDate(request.createdAt) : '',
		createdAt: request.createdAt,
		decidedOn: request.decidedAt ? formatDate(request.decidedAt) : null,
		summary: requestSummary(request, translate),
		note: request.note,
		adminNote: request.adminNote ?? null,
		discogsUrl: request.discogsReleaseId
			? discogsReleaseUrl(request.discogsReleaseId)
			: null,
		importable: !!request.discogsReleaseId,
		newAlbum: !request.album?.uid,
		catalogReleases: releasesByAlbum.get(request.album?.uid ?? '') ?? [],
	}));
}
