import {
	AlbumEntity,
	ArtistEntity,
	CollectionItemEntity,
	DEFAULT_ARTIST_TYPE,
	toCoverColor,
} from '@music-collection/api';
import {
	formatCountry,
	toAlbumCoverUrl,
	toArtistHeaderUrl,
	toArtistImageUrl,
	toDescriptions,
	toEpochMs,
	toYear,
} from '@music-collection/common/engine';

import {
	AlbumView,
	ArtistView,
	DiscographyAlbum,
	EditionTag,
	FORMAT_ORDER,
	MediaFormat,
	ReleaseView,
} from './music-view.model';

export const EDITION_TAGS: EditionTag[] = [
	'limited edition',
	'deluxe edition',
	'gatefold',
	'reissue',
	'remastered',
	'box set',
	'picture disc',
];

const MEDIA_FORMATS: MediaFormat[] = [
	'vinyl',
	'cd',
	'cassette',
	'dvd',
	'boxset',
];

function toAlbumType(format: unknown): string | null {
	if (typeof format !== 'string' || !format) {
		return null;
	}
	return format.length <= 2
		? format.toUpperCase()
		: format.charAt(0).toUpperCase() + format.slice(1);
}

export function toMediaFormat(media: unknown): MediaFormat {
	return MEDIA_FORMATS.includes(media as MediaFormat)
		? (media as MediaFormat)
		: 'other';
}

/**
 * The words a copy with a gap in its data falls back to. English by default;
 * a store with a `TextService` builds its mapper with `toReleaseViewIn`.
 */
export interface ReleaseViewWords {
	untitled: string;
	unknownArtist: string;
}

const ENGLISH_WORDS: ReleaseViewWords = {
	untitled: 'Untitled',
	unknownArtist: 'Unknown artist',
};

/** `toReleaseView` in the reader's language: `items.map(toReleaseViewIn(t))`. */
export function toReleaseViewIn(
	translate: (key: string) => string
): (item: CollectionItemEntity) => ReleaseView {
	const words: ReleaseViewWords = {
		untitled: translate('catalog.untitled'),
		unknownArtist: translate('catalog.unknownArtist'),
	};

	return (item) => toReleaseViewWith(item, words);
}

export function toReleaseView(item: CollectionItemEntity): ReleaseView {
	return toReleaseViewWith(item, ENGLISH_WORDS);
}

function toReleaseViewWith(
	item: CollectionItemEntity,
	words: ReleaseViewWords
): ReleaseView {
	const { release } = item;
	const descriptions = toDescriptions(release.formatDescription);
	// Filed under the box set medium, or only tagged as one: either way the
	// shelf draws the wide spine and the card says box set.
	const format = toMediaFormat(release.media);

	return {
		id: item.uid,
		albumId: release.album?.uid ?? '',
		releaseId: release.uid ?? null,
		title: release.album?.name || release.name || words.untitled,
		artistId: release.artist?.uid ?? '',
		artistName: release.artist?.name || words.unknownArtist,
		coverUrl: toAlbumCoverUrl(release.album),
		format,
		albumType: toAlbumType(release.album?.format),
		year: toYear(release.album?.year),
		styles: release.album?.styles ?? [],
		editions: EDITION_TAGS.filter((tag) => descriptions.includes(tag)),
		weight: descriptions.includes('180g') ? 180 : null,
		boxSet: format === 'boxset' || descriptions.includes('box set'),
		pictureDisc: descriptions.includes('picture disc'),
		addedAt: toEpochMs(item.date) ?? 0,
		labelName: release.label?.name || null,
		country: formatCountry(release.country),
		coverColor: toCoverColor(release.coverColor),
		generic: !!release.generic,
		placement: item.placement ?? null,
	};
}

export function toArtistView(artist: ArtistEntity): ArtistView {
	const imageUrl = toArtistImageUrl(artist);

	return {
		id: artist.uid,
		name: artist.name,
		type: artist.artistType ?? DEFAULT_ARTIST_TYPE,
		imageUrl,
		headerUrl: toArtistHeaderUrl(artist),
		styles: artist.styles ?? [],
		country: formatCountry(artist.country),
		formedYear: toYear(artist.formedIn),
	};
}

export function toAlbumView(album: AlbumEntity): AlbumView {
	return {
		id: album.uid,
		title: album.name,
		artistId: album.artist?.uid ?? '',
		artistName: album.artist?.name ?? '',
		coverUrl: toAlbumCoverUrl(album),
		year: toYear(album.year),
		albumType: toAlbumType(album.format),
		styles: album.styles ?? [],
		changedAt: album.updatedAt ?? 0,
	};
}

/** The artist's albums, oldest first, with the formats owned of each. */
export function toDiscography(
	albums: AlbumView[],
	releases: ReleaseView[]
): DiscographyAlbum[] {
	const owned = new Map<string, Set<MediaFormat>>();

	for (const release of releases) {
		const formats = owned.get(release.albumId) ?? new Set<MediaFormat>();
		formats.add(release.format);
		owned.set(release.albumId, formats);
	}

	return albums
		.map((album) => ({
			...album,
			ownedFormats: FORMAT_ORDER.filter((format) =>
				owned.get(album.id)?.has(format)
			),
		}))
		.sort(
			(a, b) =>
				(a.year ?? Number.MAX_SAFE_INTEGER) -
					(b.year ?? Number.MAX_SAFE_INTEGER) ||
				a.title.localeCompare(b.title)
		);
}
