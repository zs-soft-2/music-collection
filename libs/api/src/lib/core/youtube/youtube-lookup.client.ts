import { Observable, from, map } from 'rxjs';

import { Injectable, inject } from '@angular/core';
import { Functions, httpsCallable } from '@angular/fire/functions';

import {
	YOUTUBE_LOOKUP_FUNCTION,
	YoutubeAlbumApplyRequest,
	YoutubeAlbumMatchRequest,
	YoutubeLookupRequest,
	YoutubeLookupResponse,
	YoutubeVideoSearchRequest,
} from '../../domain/music/external';

/**
 * The YouTube search of the forms, through the `youtubeLookup` callable
 * (#138). The API key lives on the server only, so YouTube is never called
 * from the browser. Errors pass through unchanged: the form tells the admin
 * what went wrong (quota, no result, failure) and lets them try again.
 */
@Injectable({ providedIn: 'root' })
export class YoutubeLookupClient {
	private functions = inject(Functions);

	/** Looks the album up on YouTube Music; never writes. */
	public match$(
		request: Omit<YoutubeAlbumMatchRequest, 'kind'>
	): Observable<YoutubeLookupResponse['album-match']> {
		return this.call$({ ...request, kind: 'album-match' });
	}

	/** Writes the confirmed song pairings; the server re-checks every one. */
	public apply$(
		request: Omit<YoutubeAlbumApplyRequest, 'kind'>
	): Observable<YoutubeLookupResponse['album-apply']> {
		return this.call$({ ...request, kind: 'album-apply' });
	}

	/** Public videos for an album, a track or an artist. */
	public searchVideos$(
		request: Omit<YoutubeVideoSearchRequest, 'kind'>
	): Observable<YoutubeLookupResponse['video-search']> {
		return this.call$({ ...request, kind: 'video-search' });
	}

	private call$<R extends YoutubeLookupRequest>(
		request: R
	): Observable<YoutubeLookupResponse[R['kind']]> {
		const callable = httpsCallable<
			YoutubeLookupRequest,
			YoutubeLookupResponse[R['kind']]
		>(this.functions, YOUTUBE_LOOKUP_FUNCTION);

		return from(callable(request)).pipe(map((result) => result.data));
	}
}
