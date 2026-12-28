import { Observable } from 'rxjs';

import { EntityStateService } from '../../../common';
import { AlbumEntity, AlbumEntityAdd, AlbumEntityUpdate } from './album';
import {
	ExternalSource,
	SpotifyApplyRequest,
	SpotifyApplyResponse,
	SpotifyMatchRequest,
	SpotifyMatchResponse,
	YoutubeAlbumApplyRequest,
	YoutubeAlbumApplyResponse,
	YoutubeAlbumMatchRequest,
	YoutubeAlbumMatchResponse,
	YoutubeVideoSearchRequest,
	YoutubeVideoSearchResponse,
} from '../external';
import {
	AlbumTrackAdd,
	AlbumTrackDraft,
	ReleaseTrackDraft,
	TrackEntity,
} from '../track';
import {
	AlbumExternalProfile,
	AlbumExternalTrack,
	AlbumExternalTracks,
} from './album-external';

export abstract class AlbumStateService extends EntityStateService<
	AlbumEntity,
	AlbumEntityAdd,
	AlbumEntityUpdate
> {
	public abstract dispatchChangeNewEntityButtonEnabled(
		enabled: boolean
	): void;
	/** Looks the album of the artist up online; null when not found. */
	public abstract fetchExternalProfile$(
		artistName: string,
		name: string
	): Observable<AlbumExternalProfile | null>;
	/** The album's tracklist found online; null when not found. */
	public abstract fetchExternalTracks$(
		artistName: string,
		name: string
	): Observable<AlbumExternalTracks | null>;
	/**
	 * Looks the album up on Spotify by title and artist; never writes. The
	 * saved album's songs are paired as well.
	 */
	public abstract matchSpotify$(
		request: Omit<SpotifyMatchRequest, 'kind'>
	): Observable<SpotifyMatchResponse>;
	/** Writes the confirmed Spotify ids of the album's songs. */
	public abstract applySpotifyTrackIds$(
		request: Omit<SpotifyApplyRequest, 'kind'>
	): Observable<SpotifyApplyResponse>;
	/**
	 * Looks the album up on YouTube Music by title and artist; never writes.
	 * The saved album's songs are compared with the playlist as well.
	 */
	public abstract matchYoutube$(
		request: Omit<YoutubeAlbumMatchRequest, 'kind'>
	): Observable<YoutubeAlbumMatchResponse>;
	/** Writes the confirmed YouTube video ids of the album's songs. */
	public abstract applyYoutubeTrackIds$(
		request: Omit<YoutubeAlbumApplyRequest, 'kind'>
	): Observable<YoutubeAlbumApplyResponse>;
	/** Public YouTube videos of the album; never writes. */
	public abstract searchYoutubeVideos$(
		request: Omit<YoutubeVideoSearchRequest, 'kind' | 'target'>
	): Observable<YoutubeVideoSearchResponse>;
	/**
	 * Looks the name up in the catalog on the server — as an album title and
	 * as a band's name — and keeps whatever comes back, so that the rest of
	 * the client finds it from then on.
	 *
	 * For the reader whose catalog does not hold the albums at all: a scope
	 * narrowed to their genres, or a bundle built before the records were
	 * imported. Nothing is selected and no list is replaced — the albums
	 * simply join the ones already here.
	 */
	public abstract dispatchLookupByName(term: string): void;
	/** The album's tracks (`track` collection) in play order. */
	public abstract listTracks$(albumUid: string): Observable<TrackEntity[]>;
	/**
	 * Replaces the album's tracklist: tracks keep their id (and hand-added
	 * links) by play order, surplus tracks are deleted. The source is written
	 * on every track, so a reload can tell where the list came from.
	 */
	public abstract saveTracks(
		albumUid: string,
		tracks: AlbumExternalTrack[],
		existing: TrackEntity[],
		source: ExternalSource
	): Promise<void>;
	/**
	 * Writes one track of the album by hand: a corrected title, a missing
	 * length. Only the fields on the form are touched, so the links, the
	 * writers and the credits of the track stay as they are.
	 */
	public abstract saveAlbumTrack(track: AlbumTrackDraft): Promise<void>;
	/**
	 * Adds one track to the end of the album's own tracklist: a song the
	 * import never listed, typed in by hand. It is given the first id the
	 * album has not handed out yet, so it can never land on a track that is
	 * already there. `albumTracks` is the album's own list as it stands, and
	 * the track as written comes back — the list itself only catches up when
	 * the catalog sync does.
	 */
	public abstract addAlbumTrack(
		track: AlbumTrackAdd,
		albumTracks: TrackEntity[]
	): Promise<TrackEntity>;
	/**
	 * Takes one track off the album, with its lyrics, and closes the gap in
	 * play order behind it. `albumTracks` is the album's own list as it
	 * stands, in play order.
	 */
	public abstract deleteAlbumTrack(
		uid: string,
		albumTracks: TrackEntity[]
	): Promise<void>;
	/** The tracks one pressing added, in play order. */
	public abstract listReleaseTracks$(
		releaseUid: string
	): Observable<TrackEntity[]>;
	/** Writes one track of a pressing — a new one, or an edited one. */
	public abstract saveReleaseTrack(track: ReleaseTrackDraft): Promise<void>;
	/** Takes a pressing's track back off the album. */
	public abstract deleteReleaseTrack(uid: string): Promise<void>;
	public abstract dispatchSelectAlbumAction(album: AlbumEntity): void;
	public abstract selectNewEntityButtonEnabled$(): Observable<boolean>;
	/** Whether a name is being looked up on the server right now. */
	public abstract selectLookupLoading$(): Observable<boolean>;
	public abstract selectSearchResult$(): Observable<AlbumEntity[]>;
}
