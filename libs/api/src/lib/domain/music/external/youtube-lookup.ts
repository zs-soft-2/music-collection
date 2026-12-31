/**
 * The `youtubeLookup` callable (#138): the YouTube search of the album, track
 * and artist forms.
 *
 * One callable answers three kinds of request (`album-match`, `album-apply`,
 * `video-search`) — every new function eats 0.5 vCPU of the region's 20 vCPU
 * quota. The shapes here are the same ones `apps/functions/src/youtube-lookup.ts`
 * uses; the functions app is a separate npm project and cannot import from
 * `libs`, so the two must be kept together.
 */

/** Callable name of the YouTube search. */
export const YOUTUBE_LOOKUP_FUNCTION = 'youtubeLookup';

/** Which form the video search is for; it decides the permission asked. */
export type YoutubeLookupTarget = 'album' | 'track' | 'artist';

/**
 * One song pairing to write: the song and its YouTube Music id (#145). The
 * track's public video (`youtubeVideoId`) is a separate field.
 */
export interface YoutubeSongWrite {
	trackUid: string;
	youtubeMusicVideoId: string;
}

/**
 * Where an album's YouTube Music comes from (#146, ADR-007): the album line of
 * the artist's Topic channel, or a pasted `OLAK5uy_…` playlist.
 */
export type YoutubeAlbumSource =
	| { kind: 'topic'; channelId: string; album: string }
	| { kind: 'playlist'; playlistId: string };

/** Looks for the YouTube Music album of the given artist and title. */
export interface YoutubeAlbumMatchRequest {
	kind: 'album-match';
	artist: string;
	name: string;
	year?: number | null;
	/** The saved album, if there is one — its songs are compared as well. */
	albumUid?: string | null;
	/** The source the admin already chose (a candidate, or the filled playlist); the search is skipped. */
	source?: YoutubeAlbumSource | null;
	/** A playlist the admin already chose; read as a playlist source (older form). */
	playlistId?: string | null;
}

/** Writes the confirmed song pairings. */
export interface YoutubeAlbumApplyRequest {
	kind: 'album-apply';
	albumUid: string;
	/** The source the songs were paired with. */
	source?: YoutubeAlbumSource;
	/** Older form of a playlist source. */
	playlistId?: string;
	pairs: YoutubeSongWrite[];
}

/** Searches public videos; the query is `artist [album] [track]`. */
export interface YoutubeVideoSearchRequest {
	kind: 'video-search';
	target: YoutubeLookupTarget;
	artist: string;
	album?: string | null;
	track?: string | null;
	/**
	 * The song's length in seconds, when a single track is searched (#151): the
	 * server ranks a candidate whose length is close to it higher.
	 */
	durationSec?: number | null;
}

/** Request of the callable, told apart by `kind`. */
export type YoutubeLookupRequest =
	| YoutubeAlbumMatchRequest
	| YoutubeAlbumApplyRequest
	| YoutubeVideoSearchRequest;

/** One YouTube Music album the chooser offers. */
export interface YoutubeAlbumSuggestion {
	source: YoutubeAlbumSource;
	/** The list of a playlist source; `null` for a Topic album line. */
	playlistId: string | null;
	title: string;
	channel: string;
	thumbnailUrl: string | null;
	itemCount: number | null;
	url: string;
	/** How well it fits the searched artist and title. */
	score: number;
}

/** One song of the album and the video of the playlist paired with it. */
export interface YoutubeSongPair {
	trackUid: string;
	index: number;
	name: string;
	/** The track's YouTube Music id, if it already has one (#145). */
	existingId: string | null;
	video: { id: string; title: string } | null;
	/** Whether the pairing may be written (and so ticked in the list). */
	selectable: boolean;
}

/** How sure the album match is. */
export type YoutubeMatchStatus = 'matched' | 'unsure' | 'none';

/** Answer of an `album-match` request. */
export interface YoutubeAlbumMatchResponse {
	status: YoutubeMatchStatus;
	/** Set on a sure match (and when a source was given). */
	source: YoutubeAlbumSource | null;
	/** Set only for a playlist source (older clients read this). */
	playlistId: string | null;
	/** At most 5, best first; empty on a sure match. */
	candidates: YoutubeAlbumSuggestion[];
	/** `null` while there is no saved album or no playlist, or when the songs of a sure match could not be read. */
	songs: YoutubeSongPair[] | null;
}

/** Answer of an `album-apply` request. */
export interface YoutubeAlbumApplyResponse {
	written: number;
	skipped: number;
}

/** One public video of a video search. */
export interface YoutubeVideoResult {
	id: string;
	title: string;
	channel: string;
	thumbnailUrl: string | null;
	durationSec: number | null;
	year: number | null;
}

/** Answer of a `video-search` request. */
export interface YoutubeVideoSearchResponse {
	videos: YoutubeVideoResult[];
}

/** Maps the kind of a request to its response, as `YoutubeLookupResponse[K]`. */
export interface YoutubeLookupResponse {
	'album-match': YoutubeAlbumMatchResponse;
	'album-apply': YoutubeAlbumApplyResponse;
	'video-search': YoutubeVideoSearchResponse;
}
