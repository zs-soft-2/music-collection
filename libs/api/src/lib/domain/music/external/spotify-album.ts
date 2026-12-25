/**
 * The `spotifyAlbum` callable: pairs one album and its tracks with Spotify,
 * from the album form's "Spotify-párosítás" button.
 *
 * One callable answers both kinds of request (`match` and `apply`) — the
 * europe-west4 Cloud Run region has a 20 vCPU quota, and every new function
 * eats 0.5 vCPU of it. The shapes here are the same ones
 * `apps/functions/src/spotify-album.ts` uses; the functions app is a separate
 * npm project and cannot import from `libs`, so the two must be kept together.
 */

/** Callable name of the Spotify album pairing. */
export const SPOTIFY_ALBUM_FUNCTION = 'spotifyAlbum';

/** One track pairing to write: the song and the Spotify track it belongs to. */
export interface SpotifySongWrite {
	trackUid: string;
	spotifyTrackId: string;
}

/**
 * The Client ID and Client Secret of the user's own Spotify app. Every user
 * enters their own; the browser keeps them and sends them with every call.
 */
export interface SpotifyCredentials {
	clientId: string;
	clientSecret: string;
}

/** Looks for the Spotify album of the given artist and title. */
export interface SpotifyMatchRequest {
	kind: 'match';
	artist: string;
	name: string;
	year?: number | null;
	/** The saved album, if there is one — its tracks are paired as well. */
	albumUid?: string | null;
	/** A Spotify album the user already chose from the candidates. */
	spotifyAlbumId?: string | null;
}

/** Writes the approved pairings to the album and its tracks. */
export interface SpotifyApplyRequest {
	kind: 'apply';
	albumUid: string;
	spotifyAlbumId: string;
	pairs: SpotifySongWrite[];
}

/** Request of the callable, told apart by `kind`. */
export type SpotifyAlbumRequest = SpotifyMatchRequest | SpotifyApplyRequest;

/** What goes over the wire: the request and the caller's own Spotify keys. */
export type SpotifyAlbumCall = SpotifyAlbumRequest & {
	credentials: SpotifyCredentials;
};

/** One Spotify album the chooser offers. */
export interface SpotifyAlbumSuggestion {
	id: string;
	name: string;
	artists: string[];
	releaseDate: string | null;
	url: string;
	/** How well it fits the searched artist and title. */
	score: number;
}

/** One song of the album and the Spotify track it was paired with. */
export interface SpotifySongPair {
	trackUid: string;
	index: number;
	name: string;
	/** The Spotify id the song already has, if any. */
	existingId: string | null;
	spotifyTrack: { id: string; name: string } | null;
	/** Whether the pairing may be written (and so ticked in the list). */
	selectable: boolean;
}

/** How sure the album pairing is. */
export type SpotifyMatchStatus = 'matched' | 'unsure' | 'none';

/** Answer of a `match` request. */
export interface SpotifyMatchResponse {
	status: SpotifyMatchStatus;
	spotifyAlbumId: string | null;
	candidates: SpotifyAlbumSuggestion[];
	/** `null` while there is no saved album or no chosen Spotify album. */
	songs: SpotifySongPair[] | null;
}

/** Answer of an `apply` request. */
export interface SpotifyApplyResponse {
	written: number;
	skipped: number;
}

/** Maps the kind of a request to its response, as `SpotifyAlbumResponse[K]`. */
export interface SpotifyAlbumResponse {
	match: SpotifyMatchResponse;
	apply: SpotifyApplyResponse;
}
