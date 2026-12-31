import { isYoutubeVideoId } from '@music-collection/api';

/**
 * Every video of a band, for the artist page's "Videók" section
 * (REQ-YT-013): the artist's own videos first, then album by album in
 * discography order the album's videos and its tracks' videos. A video that
 * stands in more than one place is shown once, where it comes first.
 */
export function bandVideoIds(
	artistVideoIds: readonly string[],
	discography: readonly string[],
	albumVideoIds: Readonly<Record<string, readonly string[]>>,
	trackVideoIds: Readonly<Record<string, readonly string[]>>
): string[] {
	const ids = [
		...artistVideoIds,
		...discography.flatMap((albumId) => [
			...(albumVideoIds[albumId] ?? []),
			...(trackVideoIds[albumId] ?? []),
		]),
	];

	return [...new Set(ids.filter(isYoutubeVideoId))];
}
